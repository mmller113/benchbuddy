/**
 * BenchBuddy v2.0 — Portable `.zip` Full Vault Backup & Restore Engine
 *
 * Uses `window.JSZip` when available and includes a 100% RFC-compliant
 * pure-JS ZIP (STORE + optional native DecompressionStream DEFLATE reader)
 * fallback so backups work both offline and in headless/Node test suites.
 */

import {
  APP_VERSION,
  DEFAULT_BIN,
  getAllParts,
  getExistingIds,
  savePartsBulk,
  normalizePart,
  isValidPartId,
  formatPartId,
  formatBinNumber,
} from './db.js';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8');

// ---------------------------------------------------------------------------
// CRC-32 (IEEE 802.3)
// ---------------------------------------------------------------------------

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

/**
 * Computes standard IEEE 802.3 CRC-32 over a Uint8Array.
 * @param {Uint8Array} bytes
 * @returns {number}
 */
function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// ---------------------------------------------------------------------------
// Base64 & Image Data URL Helpers
// ---------------------------------------------------------------------------

/**
 * Converts a Uint8Array to a base64 string without overflowing the call stack.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function uint8ArrayToBase64(bytes) {
  if (typeof Buffer !== 'undefined' && typeof btoa === 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
}

/**
 * Decodes a base64 string to a Uint8Array.
 * @param {string} base64
 * @returns {Uint8Array}
 */
function base64ToUint8Array(base64) {
  const cleaned = base64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined' && typeof atob === 'undefined') {
    const buf = Buffer.from(cleaned, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Extracts raw binary bytes from a `data:...;base64,...` image Data URL.
 * Returns `null` if empty or not a valid base64 data URL.
 * @param {string} dataUrl
 * @returns {Uint8Array | null}
 */
function dataUrlToBytes(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.trim()) return null;
  const match = dataUrl.trim().match(/^data:([^;,]+)?;base64,(.+)$/i);
  if (!match || !match[2]) return null;
  try {
    return base64ToUint8Array(match[2]);
  } catch {
    return null;
  }
}

/**
 * Sniffs common image magic bytes (JPEG, PNG, WebP, GIF) to choose the right MIME type.
 * Defaults to `image/jpeg`.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function detectImageMimeType(bytes) {
  if (bytes.length >= 4) {
    // PNG: 89 50 4E 47
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return 'image/png';
    }
    // GIF: 47 49 46 38
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
      return 'image/gif';
    }
    // WebP: RIFF....WEBP
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
  }
  return 'image/jpeg';
}

/**
 * Converts binary image bytes to a Data URL.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function bytesToImageDataUrl(bytes) {
  const mime = detectImageMimeType(bytes);
  return `data:${mime};base64,${uint8ArrayToBase64(bytes)}`;
}

// ---------------------------------------------------------------------------
// Pure-JS RFC-Compliant ZIP STORE Writer & ZIP Reader
// ---------------------------------------------------------------------------

/**
 * Encodes a JS Date into MS-DOS date and time 16-bit fields.
 * @param {Date} date
 * @returns {{ dosTime: number, dosDate: number }}
 */
function toDosDateTime(date) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const year = Math.min(2107, Math.max(1980, d.getFullYear()));
  const dosTime =
    ((d.getHours() & 0x1f) << 11) |
    ((d.getMinutes() & 0x3f) << 5) |
    ((d.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((d.getMonth() + 1) & 0x0f) << 5) |
    (d.getDate() & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Normalizes a ZIP entry path to clean forward-slash relative form.
 * @param {string} p
 * @returns {string}
 */
function normalizeZipPath(p) {
  return String(p || '')
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '');
}

/**
 * Converts entry data (string, Uint8Array, ArrayBuffer, ArrayBufferView) to Uint8Array.
 * @param {string | Uint8Array | ArrayBuffer | ArrayBufferView} data
 * @returns {Uint8Array}
 */
function toUint8Array(data) {
  if (typeof data === 'string') {
    return textEncoder.encode(data);
  }
  if (data instanceof Uint8Array) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  throw new TypeError('ZIP entry data must be a string, Uint8Array, or ArrayBuffer.');
}

/**
 * Creates a 100% RFC-compliant uncompressed (STORE) ZIP archive Blob from entries.
 *
 * @param {Array<{ name: string, data: string | Uint8Array | ArrayBuffer, date?: Date }>} entries
 * @returns {Blob}
 */
export function createZipBlob(entries) {
  const normalizedList = [];
  if (entries instanceof Map) {
    for (const [name, data] of entries.entries()) {
      normalizedList.push({ name, data });
    }
  } else if (Array.isArray(entries)) {
    for (const entry of entries) {
      normalizedList.push(entry);
    }
  } else {
    throw new TypeError('createZipBlob expects an array of { name, data } entries.');
  }

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of normalizedList) {
    const cleanName = normalizeZipPath(entry.name ?? entry.path);
    if (!cleanName) continue;

    const nameBytes = textEncoder.encode(cleanName);
    const dataBytes = toUint8Array(entry.data ?? '');
    const checksum = crc32(dataBytes);
    const { dosTime, dosDate } = toDosDateTime(entry.date);

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed to extract (2.0)
    lv.setUint16(6, 0x0800, true); // General purpose bit flag (UTF-8)
    lv.setUint16(8, 0, true); // Compression method: 0 (STORE)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true); // Compressed size
    lv.setUint32(22, dataBytes.length, true); // Uncompressed size
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // Extra field length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory File Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed to extract
    cv.setUint16(8, 0x0800, true); // General purpose bit flag (UTF-8)
    cv.setUint16(10, 0, true); // Compression method: 0 (STORE)
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // Extra field length
    cv.setUint16(32, 0, true); // File comment length
    cv.setUint16(34, 0, true); // Disk number start
    cv.setUint16(36, 0, true); // Internal file attributes
    cv.setUint32(38, 0, true); // External file attributes
    cv.setUint32(42, offset, true); // Relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralDirSize = 0;
  for (const part of centralParts) {
    centralDirSize += part.length;
  }

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // EOCD signature
  ev.setUint16(4, 0, true); // Number of this disk
  ev.setUint16(6, 0, true); // Disk where central directory starts
  ev.setUint16(8, centralParts.length, true); // Entries on this disk
  ev.setUint16(10, centralParts.length, true); // Total entries
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, offset, true); // Offset of central directory
  ev.setUint16(20, 0, true); // Comment length

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

/**
 * Inflates raw DEFLATE bytes using the Web/Node Streams `DecompressionStream('deflate-raw')` API.
 * @param {Uint8Array} compressed
 * @returns {Promise<Uint8Array>}
 */
async function inflateRaw(compressed) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error(
      'This ZIP archive uses DEFLATE compression, which requires JSZip or a modern browser with DecompressionStream.'
    );
  }
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Parses a ZIP archive (Blob, File, ArrayBuffer, or Uint8Array) using pure JS.
 * Supports STORE (method 0) and DEFLATE (method 8, via `DecompressionStream('deflate-raw')`).
 * Verifies CRC-32 checksums on every extracted entry.
 *
 * @param {Blob | ArrayBuffer | Uint8Array} blob
 * @returns {Promise<Array<{ name: string, data: Uint8Array }>>}
 */
export async function parseZipBlob(blob) {
  let bytes;
  if (blob instanceof Uint8Array) {
    bytes = blob;
  } else if (blob instanceof ArrayBuffer) {
    bytes = new Uint8Array(blob);
  } else if (blob && typeof blob.arrayBuffer === 'function') {
    bytes = new Uint8Array(await blob.arrayBuffer());
  } else {
    throw new TypeError('parseZipBlob expects a Blob, File, ArrayBuffer, or Uint8Array.');
  }

  if (bytes.length < 22) {
    throw new Error('Invalid ZIP file: archive is too small.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Search backward for End of Central Directory (0x06054b50)
  const minEocdPos = Math.max(0, bytes.length - 65557);
  let eocdPos = -1;
  for (let pos = bytes.length - 22; pos >= minEocdPos; pos--) {
    if (view.getUint32(pos, true) === 0x06054b50) {
      const commentLen = view.getUint16(pos + 20, true);
      if (pos + 22 + commentLen === bytes.length) {
        eocdPos = pos;
        break;
      }
    }
  }

  if (eocdPos === -1) {
    throw new Error('Invalid ZIP file: End of Central Directory record not found.');
  }

  const totalEntries = view.getUint16(eocdPos + 10, true);
  const cdSize = view.getUint32(eocdPos + 12, true);
  const cdOffset = view.getUint32(eocdPos + 16, true);

  if (cdOffset + cdSize > bytes.length) {
    throw new Error('Invalid ZIP file: Central Directory extends past end of file.');
  }

  const entries = [];
  let cursor = cdOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error('Invalid ZIP file: malformed Central Directory entry.');
    }

    const compressionMethod = view.getUint16(cursor + 10, true);
    const expectedCrc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + nameLen);
    const name = normalizeZipPath(textDecoder.decode(nameBytes));

    cursor += 46 + nameLen + extraLen + commentLen;

    // Skip directory entries
    if (!name || name.endsWith('/')) continue;

    if (
      localHeaderOffset + 30 > bytes.length ||
      view.getUint32(localHeaderOffset, true) !== 0x04034b50
    ) {
      throw new Error(`Invalid ZIP file: missing Local File Header for "${name}".`);
    }

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > bytes.length) {
      throw new Error(`Invalid ZIP file: truncated data for "${name}".`);
    }

    const compressedData = bytes.slice(dataStart, dataEnd);
    let data;

    if (compressionMethod === 0) {
      data = compressedData;
    } else if (compressionMethod === 8) {
      data = await inflateRaw(compressedData);
    } else {
      throw new Error(`Unsupported ZIP compression method (${compressionMethod}) for "${name}".`);
    }

    if (data.length !== uncompressedSize) {
      throw new Error(`ZIP integrity error: size mismatch for "${name}".`);
    }

    const actualCrc = crc32(data);
    if (actualCrc !== expectedCrc) {
      throw new Error(`ZIP integrity error: CRC-32 mismatch for "${name}".`);
    }

    entries.push({ name, data });
  }

  return entries;
}

// ---------------------------------------------------------------------------
// Backup Export, Inspection & Import (BenchBuddy v2.0)
// ---------------------------------------------------------------------------

/**
 * Formats a Date as local `YYYY-MM-DD`.
 * @param {Date} date
 * @returns {string}
 */
function formatLocalDateStamp(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Triggers a browser file download for a Blob.
 * @param {Blob} blob
 * @param {string} filename
 */
function triggerBrowserDownload(blob, filename) {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  // Give mobile browsers (Android Chrome / Pixel 9 Pro) plenty of time to start the download
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore cleanup errors
    }
  }, 15000);
}

/**
 * Exports all parts in `BenchBuddyDB_v2` to a portable `.zip` backup containing
 * human-readable v2 `inventory.json` and binary `images/{id}_front.jpg` / `images/{id}_back.jpg`.
 *
 * @returns {Promise<{ filename: string, partCount: number, imageCount: number, byteSize: number, blob: Blob }>}
 */
export async function exportBackupZip() {
  const parts = await getAllParts();
  const now = new Date();
  const imageEntries = [];
  const exportedParts = [];

  for (const rawPart of parts) {
    const part = normalizePart(rawPart);
    const id = part.id;

    let frontImageFile = '';
    const frontBytes = dataUrlToBytes(part.frontImageDataUrl);
    if (frontBytes && frontBytes.length > 0) {
      frontImageFile = `images/${id}_front.jpg`;
      imageEntries.push({ name: frontImageFile, data: frontBytes, date: now });
    }

    let backImageFile = '';
    const backBytes = dataUrlToBytes(part.backImageDataUrl);
    if (backBytes && backBytes.length > 0) {
      backImageFile = `images/${id}_back.jpg`;
      imageEntries.push({ name: backImageFile, data: backBytes, date: now });
    }

    const { frontImageDataUrl: _f, backImageDataUrl: _b, ...cleanFields } = part;
    exportedParts.push({
      ...cleanFields,
      frontImageFile,
      backImageFile,
    });
  }

  const manifest = {
    schemaVersion: 2,
    app: 'BenchBuddy',
    appVersion: APP_VERSION,
    exportedAt: now.toISOString(),
    count: exportedParts.length,
    parts: exportedParts,
  };

  const jsonText = JSON.stringify(manifest, null, 2);
  let blob;

  const JSZipCtor = typeof window !== 'undefined' ? window.JSZip : undefined;
  if (typeof JSZipCtor === 'function') {
    const zip = new JSZipCtor();
    zip.file('inventory.json', jsonText, { date: now });
    for (const img of imageEntries) {
      zip.file(img.name, img.data, {
        binary: true,
        compression: 'STORE',
        date: now,
      });
    }
    blob = await zip.generateAsync({
      type: 'blob',
      mimeType: 'application/zip',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  } else {
    const entries = [
      { name: 'inventory.json', data: jsonText, date: now },
      ...imageEntries,
    ];
    blob = createZipBlob(entries);
  }

  const dateStamp = formatLocalDateStamp(now);
  const filename = `BenchBuddy_v2_Backup_${dateStamp}_${parts.length}parts.zip`;

  triggerBrowserDownload(blob, filename);

  return {
    filename,
    partCount: parts.length,
    imageCount: imageEntries.length,
    byteSize: blob.size,
    blob,
  };
}

/**
 * Loads all files from a ZIP archive into a Map<normalizedPath, Uint8Array>,
 * using `window.JSZip` when available and falling back cleanly to `parseZipBlob`.
 * @param {Blob | File | ArrayBuffer | Uint8Array} fileOrBlob
 * @returns {Promise<Map<string, Uint8Array>>}
 */
async function readZipEntriesMap(fileOrBlob) {
  const fileMap = new Map();
  const JSZipCtor = typeof window !== 'undefined' ? window.JSZip : undefined;

  if (typeof JSZipCtor === 'function' && typeof JSZipCtor.loadAsync === 'function') {
    try {
      const zip = await JSZipCtor.loadAsync(fileOrBlob);
      const tasks = [];
      zip.forEach((relativePath, zipEntry) => {
        if (zipEntry.dir) return;
        const cleanPath = normalizeZipPath(relativePath);
        if (!cleanPath) return;
        tasks.push(
          zipEntry.async('uint8array').then((bytes) => {
            fileMap.set(cleanPath, bytes);
          })
        );
      });
      await Promise.all(tasks);
      return fileMap;
    } catch (jszipErr) {
      try {
        const parsed = await parseZipBlob(fileOrBlob);
        for (const entry of parsed) {
          fileMap.set(normalizeZipPath(entry.name), entry.data);
        }
        return fileMap;
      } catch {
        throw jszipErr;
      }
    }
  }

  const parsed = await parseZipBlob(fileOrBlob);
  for (const entry of parsed) {
    fileMap.set(normalizeZipPath(entry.name), entry.data);
  }
  return fileMap;
}

/**
 * Resolves an image entry from the ZIP file map, checking explicit path,
 * optional nested root prefix, and standard `images/{ID}_{side}.jpg` fallbacks.
 * @param {Map<string, Uint8Array>} fileMap
 * @param {string} basePrefix
 * @param {string} explicitPath
 * @param {string[]} candidateIds
 * @param {'front' | 'back'} side
 * @returns {Uint8Array | null}
 */
function lookupImageBytes(fileMap, basePrefix, explicitPath, candidateIds, side) {
  const candidates = [];

  if (typeof explicitPath === 'string' && explicitPath.trim()) {
    const clean = normalizeZipPath(explicitPath.trim());
    if (basePrefix) candidates.push(`${basePrefix}${clean}`);
    candidates.push(clean);
  }

  for (const id of candidateIds) {
    if (!id) continue;
    const std = `images/${id}_${side}.jpg`;
    if (basePrefix) candidates.push(`${basePrefix}${std}`);
    candidates.push(std);
  }

  for (const path of candidates) {
    if (fileMap.has(path)) {
      return fileMap.get(path);
    }
  }

  // Case-insensitive fallback (helpful if re-zipped on Windows)
  const lowerCandidates = new Set(candidates.map((c) => c.toLowerCase()));
  for (const [key, value] of fileMap.entries()) {
    if (lowerCandidates.has(key.toLowerCase())) {
      return value;
    }
  }

  return null;
}

/**
 * Checks whether a raw ID string/number represents a valid numeric Part ID (`1..9999`),
 * rejecting legacy alphanumeric IDs like `'K7M4'`.
 * @param {unknown} rawId
 * @returns {string}
 */
function parseNumericBackupId(rawId) {
  if (typeof rawId === 'number') {
    return formatPartId(rawId);
  }
  if (typeof rawId === 'string') {
    const trimmed = rawId.trim();
    if (/^#?\d{1,4}$/.test(trimmed)) {
      return formatPartId(trimmed);
    }
  }
  return '';
}

/**
 * Inspects a `.zip` backup file without modifying IndexedDB.
 * Parses `inventory.json`, reconstructs embedded images, and normalizes all parts
 * to the BenchBuddy v2.0 schema (safely upgrading any missing `binNumber` to `'01'`
 * and assigning non-colliding sequential 4-digit IDs for legacy/invalid IDs).
 *
 * @param {Blob | File | ArrayBuffer | Uint8Array} fileOrBlob
 * @returns {Promise<{ count: number, exportedAt: string | null, schemaVersion: number, imageCount: number, parts: object[] }>}
 */
export async function inspectBackupZip(fileOrBlob) {
  if (!fileOrBlob) {
    throw new Error('No backup file provided.');
  }

  const fileMap = await readZipEntriesMap(fileOrBlob);

  // Locate inventory.json at root or inside a single wrapper folder
  let inventoryPath = null;
  if (fileMap.has('inventory.json')) {
    inventoryPath = 'inventory.json';
  } else {
    for (const key of fileMap.keys()) {
      const lower = key.toLowerCase();
      if (lower === 'inventory.json' || lower.endsWith('/inventory.json')) {
        inventoryPath = key;
        break;
      }
    }
  }

  if (!inventoryPath) {
    throw new Error('Invalid BenchBuddy backup: inventory.json was not found inside the ZIP file.');
  }

  const basePrefix = inventoryPath.includes('/')
    ? inventoryPath.slice(0, inventoryPath.lastIndexOf('/') + 1)
    : '';

  let parsedJson;
  try {
    const jsonString = textDecoder.decode(fileMap.get(inventoryPath));
    parsedJson = JSON.parse(jsonString);
  } catch {
    throw new Error('Invalid BenchBuddy backup: inventory.json is not valid JSON.');
  }

  let rawParts;
  let exportedAt = null;
  let schemaVersion = 2;

  if (Array.isArray(parsedJson)) {
    rawParts = parsedJson;
    schemaVersion = 1;
  } else if (parsedJson && typeof parsedJson === 'object' && Array.isArray(parsedJson.parts)) {
    rawParts = parsedJson.parts;
    if (typeof parsedJson.exportedAt === 'string' && parsedJson.exportedAt.trim()) {
      exportedAt = parsedJson.exportedAt.trim();
    }
    if (typeof parsedJson.schemaVersion === 'number') {
      schemaVersion = parsedJson.schemaVersion;
    }
  } else {
    throw new Error('Invalid BenchBuddy backup: inventory.json does not contain a parts array.');
  }

  // Track already-claimed numeric IDs (from DB + valid entries in this backup)
  // so legacy/missing IDs receive collision-free sequential 4-digit IDs.
  const reservedIds = new Set();
  if (typeof indexedDB !== 'undefined') {
    try {
      const dbIds = await getExistingIds();
      for (const id of dbIds) {
        if (isValidPartId(id)) reservedIds.add(id);
      }
    } catch {
      // Allow inspection in environments without IndexedDB
    }
  }

  for (const raw of rawParts) {
    if (!raw || typeof raw !== 'object') continue;
    const validId = parseNumericBackupId(raw.id);
    if (isValidPartId(validId)) {
      reservedIds.add(validId);
    }
  }

  let nextSeq = 0;
  for (const id of reservedIds) {
    const n = Number(id);
    if (n > nextSeq) nextSeq = n;
  }

  const parts = [];
  const usedInBackup = new Set();
  let imageCount = 0;

  for (const raw of rawParts) {
    if (!raw || typeof raw !== 'object') continue;

    const origId = raw.id !== undefined && raw.id !== null ? String(raw.id).trim() : '';
    const parsedNumericId = parseNumericBackupId(raw.id);
    let finalId;

    if (isValidPartId(parsedNumericId) && !usedInBackup.has(parsedNumericId)) {
      finalId = parsedNumericId;
    } else {
      do {
        nextSeq += 1;
        if (nextSeq > 9999) {
          throw new Error('Backup exceeds maximum sequential Part ID limit (#9999).');
        }
        finalId = String(nextSeq).padStart(4, '0');
      } while (reservedIds.has(finalId) || usedInBackup.has(finalId));
      reservedIds.add(finalId);
    }
    usedInBackup.add(finalId);

    const candidateIds = [];
    if (origId) {
      candidateIds.push(origId);
      const upperOrig = origId.toUpperCase();
      if (upperOrig !== origId) candidateIds.push(upperOrig);
    }
    if (!candidateIds.includes(finalId)) {
      candidateIds.push(finalId);
    }

    // Reconstruct front image
    let frontImageDataUrl = '';
    const frontBytes = lookupImageBytes(
      fileMap,
      basePrefix,
      raw.frontImageFile,
      candidateIds,
      'front'
    );
    if (frontBytes && frontBytes.length > 0) {
      frontImageDataUrl = bytesToImageDataUrl(frontBytes);
      imageCount++;
    } else if (
      typeof raw.frontImageDataUrl === 'string' &&
      raw.frontImageDataUrl.trim().startsWith('data:image/')
    ) {
      frontImageDataUrl = raw.frontImageDataUrl.trim();
      imageCount++;
    }

    // Reconstruct back image
    let backImageDataUrl = '';
    const backBytes = lookupImageBytes(
      fileMap,
      basePrefix,
      raw.backImageFile,
      candidateIds,
      'back'
    );
    if (backBytes && backBytes.length > 0) {
      backImageDataUrl = bytesToImageDataUrl(backBytes);
      imageCount++;
    } else if (
      typeof raw.backImageDataUrl === 'string' &&
      raw.backImageDataUrl.trim().startsWith('data:image/')
    ) {
      backImageDataUrl = raw.backImageDataUrl.trim();
      imageCount++;
    }

    const binNumber =
      raw.binNumber !== undefined && raw.binNumber !== null && String(raw.binNumber).trim() !== ''
        ? formatBinNumber(raw.binNumber)
        : DEFAULT_BIN;

    const normalized = normalizePart({
      ...raw,
      id: finalId,
      binNumber,
      frontImageDataUrl,
      backImageDataUrl,
    });

    parts.push(normalized);
  }

  return {
    count: parts.length,
    exportedAt,
    schemaVersion,
    imageCount,
    parts,
  };
}

/**
 * Imports parts from a `.zip` backup file into `BenchBuddyDB_v2`.
 *
 * @param {Blob | File | ArrayBuffer | Uint8Array} fileOrBlob
 * @param {'merge' | 'replace'} [mode='merge']
 * @returns {Promise<{ mode: 'merge' | 'replace', importedCount: number, totalCount: number, addedCount: number, updatedCount: number, imageCount: number }>}
 */
export async function importBackupZip(fileOrBlob, mode = 'merge') {
  const normalizedMode = mode === 'replace' ? 'replace' : 'merge';
  const inspected = await inspectBackupZip(fileOrBlob);
  const existingIds = await getExistingIds();

  let addedCount = 0;
  let updatedCount = 0;
  const seenImportIds = new Set();

  for (const part of inspected.parts) {
    if (seenImportIds.has(part.id)) continue;
    seenImportIds.add(part.id);

    if (existingIds.has(part.id)) {
      updatedCount++;
    } else {
      addedCount++;
    }
  }

  await savePartsBulk(inspected.parts, { replace: normalizedMode === 'replace' });

  const afterIds = await getExistingIds();
  const totalCount = afterIds.size;

  return {
    mode: normalizedMode,
    importedCount: inspected.parts.length,
    totalCount,
    addedCount,
    updatedCount,
    imageCount: inspected.imageCount,
  };
}
