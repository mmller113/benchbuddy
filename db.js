/**
 * BenchBuddy v2.0 — Local IndexedDB Storage, Sequential Part IDs & Sticky Bin Layer
 *
 * Manages offline-first storage in IndexedDB (`BenchBuddyDB_v2` / `parts`),
 * enforces the BenchBuddy v2.0 Part schema, allocates strictly upward 4-digit
 * sequential Part IDs (`0001`–`9999`), persists sticky 2-digit Bins (`01`–`99`),
 * provides Factory Reset, and reports local storage usage.
 */

export const APP_VERSION = '2.0';
export const DB_NAME = 'BenchBuddyDB_v2';
export const DB_VERSION = 1;
export const STORE_NAME = 'parts';

export const LAST_BIN_STORAGE_KEY = 'benchbuddy_last_bin';
export const DEFAULT_BIN = '01';

const LEGACY_DB_NAME = 'BenchBuddyDB';
const API_KEY_STORAGE_KEY = 'benchbuddy_gemini_api_key';

export const CATEGORIES = [
  'Microcontroller',
  'Sensor',
  'Power',
  'Display',
  'Wireless / RF',
  'Motor / Driver',
  'Audio',
  'Interface / Adapter',
  'Passive / Misc',
];

export const VERDICTS = ['KEEP', 'MAYBE', 'TOSS'];

export const STATUS_TAGS = ['Available', 'Reserved / In Project'];

const CATEGORY_LOOKUP = new Map(CATEGORIES.map((c) => [c.toLowerCase(), c]));
const VERDICT_LOOKUP = new Map(VERDICTS.map((v) => [v.toUpperCase(), v]));
const STATUS_LOOKUP = new Map(STATUS_TAGS.map((s) => [s.toLowerCase(), s]));

let dbPromise = null;

// ---------------------------------------------------------------------------
// Sequential 4-Digit Part ID Helpers (`0001`–`9999`)
// ---------------------------------------------------------------------------

/**
 * Extracts digits from `raw`; if the resulting integer is in `1..9999`,
 * returns a zero-padded 4-digit string (`'0001'`..`'9999'`), else `''`.
 * @param {unknown} raw
 * @returns {string}
 */
export function formatPartId(raw) {
  if (raw === null || raw === undefined) return '';
  let num;
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw)) return '';
    num = raw;
  } else {
    const digits = String(raw).replace(/\D/g, '');
    if (!digits) return '';
    num = parseInt(digits, 10);
  }
  if (!Number.isFinite(num) || num < 1 || num > 9999) return '';
  return String(num).padStart(4, '0');
}

/**
 * Returns true iff `id` is a 4-digit numeric string from `'0001'` to `'9999'`.
 * @param {unknown} id
 * @returns {boolean}
 */
export function isValidPartId(id) {
  if (typeof id !== 'string') return false;
  return /^\d{4}$/.test(id) && Number(id) >= 1;
}

/**
 * Strips non-digit characters and slices to at most 4 characters for live input editing.
 * @param {unknown} raw
 * @returns {string}
 */
export function sanitizePartIdInput(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw).replace(/\D/g, '').slice(0, 4);
}

/**
 * Computes the next strictly upward sequential 4-digit Part ID (`Highest + 1`)
 * across all records in `BenchBuddyDB_v2`. Defaults to `'0001'` when empty and
 * NEVER auto-fills deleted gaps. Throws if `max >= 9999`.
 * @returns {Promise<string>}
 */
export async function getNextSequentialPartId() {
  let max = 0;

  if (typeof indexedDB !== 'undefined') {
    const existing = await getExistingIds();
    for (const id of existing) {
      if (isValidPartId(id)) {
        const n = Number(id);
        if (n > max) max = n;
      }
    }
  }

  if (max >= 9999) {
    throw new Error('Part ID limit reached (#9999). Cannot auto-increment beyond 9999.');
  }

  return String(max + 1).padStart(4, '0');
}

// ---------------------------------------------------------------------------
// Sticky 2-Digit Bin Helpers (`01`–`99`)
// ---------------------------------------------------------------------------

/**
 * Clamps a numeric bin value into `1..99` and returns a 2-digit zero-padded string
 * (`'01'`..`'99'`). Falls back to `'01'` for invalid/empty inputs.
 * @param {unknown} raw
 * @returns {string}
 */
export function formatBinNumber(raw) {
  if (raw === null || raw === undefined) return DEFAULT_BIN;
  let num;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return DEFAULT_BIN;
    num = raw;
  } else {
    const str = String(raw).trim();
    if (!str) return DEFAULT_BIN;
    const signedMatch = str.match(/-?\d+/);
    if (!signedMatch) return DEFAULT_BIN;
    num = parseInt(signedMatch[0], 10);
  }
  if (!Number.isFinite(num)) return DEFAULT_BIN;
  const clamped = Math.min(99, Math.max(1, Math.floor(num)));
  return String(clamped).padStart(2, '0');
}

/**
 * Returns true iff `bin` is a 2-digit numeric string from `'01'` to `'99'`.
 * @param {unknown} bin
 * @returns {boolean}
 */
export function isValidBinNumber(bin) {
  if (typeof bin !== 'string') return false;
  if (!/^\d{2}$/.test(bin)) return false;
  const n = Number(bin);
  return n >= 1 && n <= 99;
}

/**
 * Reads the sticky last-used Bin number from `localStorage` (defaults to `'01'`).
 * @returns {string}
 */
export function getLastBin() {
  if (typeof localStorage === 'undefined') return DEFAULT_BIN;
  try {
    const stored = localStorage.getItem(LAST_BIN_STORAGE_KEY);
    return formatBinNumber(stored);
  } catch {
    return DEFAULT_BIN;
  }
}

/**
 * Persists the sticky last-used Bin number to `localStorage` and returns the formatted string.
 * @param {unknown} bin
 * @returns {string}
 */
export function setLastBin(bin) {
  const formatted = formatBinNumber(bin);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LAST_BIN_STORAGE_KEY, formatted);
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }
  return formatted;
}

// ---------------------------------------------------------------------------
// Schema Normalization & Status Helpers
// ---------------------------------------------------------------------------

/**
 * Returns the effective display/export availability status for a part.
 * @param {{ quantity?: number, statusTag?: string } | null | undefined} part
 * @returns {'Out of Stock (0)' | 'Reserved / In Project' | 'Available'}
 */
export function getEffectiveStatus(part) {
  if (Number(part?.quantity) <= 0) {
    return 'Out of Stock (0)';
  }
  return part?.statusTag === 'Reserved / In Project' ? 'Reserved / In Project' : 'Available';
}

/**
 * Normalizes a text field safely.
 * @param {unknown} val
 * @param {string} [fallback='']
 * @returns {string}
 */
function normalizeText(val, fallback = '') {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return fallback;
}

/**
 * Normalizes an integer count field clamped to `0..999`.
 * @param {unknown} val
 * @param {number} defaultVal
 * @returns {number}
 */
function normalizeClampedCount(val, defaultVal) {
  if (val === undefined || val === null || val === '') return defaultVal;
  const num = Number(val);
  if (!Number.isFinite(num)) return defaultVal;
  return Math.min(999, Math.max(0, Math.floor(num)));
}

/**
 * Normalizes an ISO timestamp string, falling back to `fallback`.
 * @param {unknown} val
 * @param {string} fallback
 * @returns {string}
 */
function normalizeTimestamp(val, fallback) {
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val.trim());
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return fallback;
}

/**
 * Normalizes a Part ID strictly if it is a pure numeric / `#`-prefixed 1–4 digit string or integer.
 * Rejects alphanumeric legacy strings like `'K7M4'` (returns `''`).
 * @param {unknown} raw
 * @returns {string}
 */
function normalizeStrictPartId(raw) {
  if (typeof raw === 'number') {
    return formatPartId(raw);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^#?\d{1,4}$/.test(trimmed)) {
      return formatPartId(trimmed);
    }
  }
  return '';
}

/**
 * Ensures a valid, complete Part object conforming strictly to the BenchBuddy v2.0 schema.
 * @param {Record<string, any>} [raw]
 * @returns {object}
 */
export function normalizePart(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const now = new Date().toISOString();

  const createdAt = normalizeTimestamp(src.createdAt, now);
  const updatedAt = normalizeTimestamp(src.updatedAt, createdAt);

  const rawCategory = normalizeText(src.category).toLowerCase();
  const category = CATEGORY_LOOKUP.get(rawCategory) || 'Passive / Misc';

  const rawVerdict = normalizeText(src.verdict).toUpperCase();
  const verdict = VERDICT_LOOKUP.get(rawVerdict) || 'MAYBE';

  const rawStatus = normalizeText(src.statusTag).toLowerCase();
  const statusTag = STATUS_LOOKUP.get(rawStatus) || 'Available';

  return {
    id: normalizeStrictPartId(src.id),
    binNumber: formatBinNumber(src.binNumber),
    createdAt,
    updatedAt,
    partName: normalizeText(src.partName),
    mainChip: normalizeText(src.mainChip),
    category,
    interfaceBus: normalizeText(src.interfaceBus),
    operatingVoltage: normalizeText(src.operatingVoltage),
    summary: normalizeText(src.summary),
    projectIdeas: normalizeText(src.projectIdeas),
    specsAndPinout: normalizeText(src.specsAndPinout),
    logicVoltageWarning: normalizeText(src.logicVoltageWarning),
    verdict,
    verdictReason: normalizeText(src.verdictReason),
    quantity: normalizeClampedCount(src.quantity, 1),
    inUseCount: normalizeClampedCount(src.inUseCount, 0),
    statusTag,
    clueUsed: normalizeText(src.clueUsed),
    personalNotes: normalizeText(src.personalNotes),
    frontImageDataUrl: typeof src.frontImageDataUrl === 'string' ? src.frontImageDataUrl.trim() : '',
    backImageDataUrl: typeof src.backImageDataUrl === 'string' ? src.backImageDataUrl.trim() : '',
  };
}

// ---------------------------------------------------------------------------
// IndexedDB Infrastructure
// ---------------------------------------------------------------------------

/**
 * Dispatches the `benchbuddy:inventory-changed` window event when running in a browser.
 * @param {Record<string, any>} detail
 */
function dispatchInventoryChanged(detail) {
  if (
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function' &&
    typeof CustomEvent === 'function'
  ) {
    window.dispatchEvent(new CustomEvent('benchbuddy:inventory-changed', { detail }));
  }
}

/**
 * Wraps an IDBRequest in a Promise.
 * @template T
 * @param {IDBRequest<T>} request
 * @returns {Promise<T>}
 */
function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
  });
}

/**
 * Waits for an IDBTransaction to complete.
 * @param {IDBTransaction} tx
 * @returns {Promise<void>}
 */
function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

/**
 * Best-effort, fire-and-forget deletion of legacy v1 `BenchBuddyDB` so old v1 test
 * photos do not occupy phone storage.
 */
function cleanupLegacyV1Database() {
  if (typeof indexedDB === 'undefined' || typeof indexedDB.deleteDatabase !== 'function') {
    return;
  }
  try {
    const req = indexedDB.deleteDatabase(LEGACY_DB_NAME);
    if (req && typeof req === 'object') {
      req.onerror = () => {};
      req.onblocked = () => {};
    }
  } catch {
    // Best-effort cleanup only
  }
}

/**
 * Opens (and initializes/upgrades if needed) the `BenchBuddyDB_v2` IndexedDB database.
 * @returns {Promise<IDBDatabase>}
 */
export async function openDB() {
  if (typeof indexedDB === 'undefined') {
    throw new Error('IndexedDB is not available in this environment.');
  }

  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      let store;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      } else {
        store = event.target.transaction.objectStore(STORE_NAME);
      }

      const indexNames = ['binNumber', 'createdAt', 'updatedAt', 'category', 'verdict', 'statusTag'];
      for (const idx of indexNames) {
        if (!store.indexNames.contains(idx)) {
          store.createIndex(idx, idx, { unique: false });
        }
      }

      // Clean up legacy v1 BenchBuddyDB in the background on first v2 initialization
      cleanupLegacyV1Database();
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error(`Failed to open ${DB_NAME}`));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new Error(`${DB_NAME} open request was blocked by another tab`));
    };
  });

  return dbPromise;
}

// ---------------------------------------------------------------------------
// CRUD Operations & Factory Reset
// ---------------------------------------------------------------------------

/**
 * Returns all saved parts sorted by `binNumber` ascending (`01` -> `99`),
 * then numeric `id` ascending (`0001` -> `9999`).
 * @returns {Promise<object[]>}
 */
export async function getAllParts() {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const rawParts = await requestToPromise(store.getAll());

  return rawParts
    .map((part) => normalizePart(part))
    .sort((a, b) => {
      const binDiff = Number(a.binNumber) - Number(b.binNumber);
      if (binDiff !== 0) return binDiff;
      const idDiff = Number(a.id) - Number(b.id);
      if (idDiff !== 0) return idDiff;
      return a.id.localeCompare(b.id);
    });
}

/**
 * Returns a single part by its 4-digit Part ID (or numeric equivalent), or `null`.
 * @param {string | number} id
 * @returns {Promise<object | null>}
 */
export async function getPart(id) {
  const key = formatPartId(id);
  if (!key) return null;

  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const found = await requestToPromise(store.get(key));
  return found ? normalizePart(found) : null;
}

/**
 * Saves (inserts or updates) a single part record in IndexedDB.
 * Preserves existing `createdAt` on update, refreshes `updatedAt`, updates the
 * sticky last-used Bin (`setLastBin`), and dispatches `benchbuddy:inventory-changed`.
 * @param {Record<string, any>} part
 * @returns {Promise<object>}
 */
export async function savePart(part) {
  const normalized = normalizePart(part);
  if (!isValidPartId(normalized.id)) {
    normalized.id = await getNextSequentialPartId();
  }

  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);

  const existing = await requestToPromise(store.get(normalized.id));
  const now = new Date().toISOString();

  const record = {
    ...normalized,
    createdAt:
      existing && typeof existing.createdAt === 'string' && existing.createdAt
        ? existing.createdAt
        : part && typeof part.createdAt === 'string' && part.createdAt.trim()
          ? normalized.createdAt
          : now,
    updatedAt: now,
  };

  store.put(record);
  await transactionDone(tx);

  setLastBin(record.binNumber);
  dispatchInventoryChanged({ action: 'save', id: record.id, binNumber: record.binNumber });
  return record;
}

/**
 * Saves multiple parts in a single readwrite IndexedDB transaction.
 * If `{ replace: true }`, clears the object store first.
 * @param {Array<Record<string, any>>} parts
 * @param {{ replace?: boolean }} [options]
 * @returns {Promise<{ count: number }>}
 */
export async function savePartsBulk(parts, { replace = false } = {}) {
  const list = Array.isArray(parts) ? parts : [];
  const existingIds = replace ? new Set() : await getExistingIds();

  let maxId = 0;
  for (const id of existingIds) {
    if (isValidPartId(id)) {
      const n = Number(id);
      if (n > maxId) maxId = n;
    }
  }
  for (const raw of list) {
    const candidate = normalizeStrictPartId(raw?.id);
    if (isValidPartId(candidate)) {
      const n = Number(candidate);
      if (n > maxId) maxId = n;
    }
  }

  const usedIds = new Set(existingIds);
  const prepared = [];

  for (const raw of list) {
    const normalized = normalizePart(raw);
    if (!isValidPartId(normalized.id)) {
      do {
        maxId += 1;
        if (maxId > 9999) {
          throw new Error('Part ID limit reached (#9999) during bulk save.');
        }
        normalized.id = String(maxId).padStart(4, '0');
      } while (usedIds.has(normalized.id));
    }
    usedIds.add(normalized.id);
    prepared.push(normalized);
  }

  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);

  if (replace) {
    store.clear();
  }

  for (const record of prepared) {
    store.put(record);
  }

  await transactionDone(tx);

  dispatchInventoryChanged({
    action: replace ? 'replace' : 'bulk-save',
    count: prepared.length,
  });

  return { count: prepared.length };
}

/**
 * Deletes a single part by Part ID and dispatches `benchbuddy:inventory-changed`.
 * @param {string | number} id
 * @returns {Promise<void>}
 */
export async function deletePart(id) {
  const key = formatPartId(id);
  if (!key) return;

  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  store.delete(key);
  await transactionDone(tx);

  dispatchInventoryChanged({ action: 'delete', id: key });
}

/**
 * Clears all parts from `BenchBuddyDB_v2` and dispatches `benchbuddy:inventory-changed`.
 * @returns {Promise<void>}
 */
export async function clearAllParts() {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  store.clear();
  await transactionDone(tx);

  dispatchInventoryChanged({ action: 'clear' });
}

/**
 * Returns a Set of all existing Part IDs in `BenchBuddyDB_v2`.
 * @returns {Promise<Set<string>>}
 */
export async function getExistingIds() {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const keys = await requestToPromise(store.getAllKeys());
  return new Set(keys.map((k) => String(k).trim()));
}

/**
 * Factory Reset: wipes all records in `BenchBuddyDB_v2`, best-effort deletes legacy
 * `BenchBuddyDB`, resets sticky bin to `'01'`, optionally clears the stored Gemini
 * API key when `keepApiKey === false`, and dispatches `benchbuddy:inventory-changed`.
 * @param {{ keepApiKey?: boolean }} [options]
 * @returns {Promise<{ ok: true }>}
 */
export async function factoryResetAllData({ keepApiKey = true } = {}) {
  if (typeof indexedDB !== 'undefined') {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    await transactionDone(tx);

    cleanupLegacyV1Database();
  }

  setLastBin(DEFAULT_BIN);

  if (keepApiKey === false && typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  dispatchInventoryChanged({ action: 'factory-reset', keepApiKey: Boolean(keepApiKey) });
  return { ok: true };
}

/**
 * Computes exact UTF-8 byte usage across all stored parts & images, counts distinct
 * populated bins, and queries `navigator.storage.estimate()` when available.
 * @returns {Promise<{ partCount: number, binCount: number, estimatedBytes: number, usageBytes: number | null, quotaBytes: number | null }>}
 */
export async function getStorageStats() {
  const parts = await getAllParts();
  const encoder = new TextEncoder();
  const bins = new Set();

  let estimatedBytes = 0;
  for (const part of parts) {
    bins.add(part.binNumber);
    estimatedBytes += encoder.encode(JSON.stringify(part)).length;
  }

  let usageBytes = null;
  let quotaBytes = null;

  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.estimate === 'function'
  ) {
    try {
      const estimate = await navigator.storage.estimate();
      if (typeof estimate?.usage === 'number') usageBytes = estimate.usage;
      if (typeof estimate?.quota === 'number') quotaBytes = estimate.quota;
    } catch {
      // Ignore browser storage quota API restrictions
    }
  }

  return {
    partCount: parts.length,
    binCount: bins.size,
    estimatedBytes,
    usageBytes,
    quotaBytes,
  };
}
