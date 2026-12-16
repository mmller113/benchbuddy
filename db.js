/**
 * BenchBuddy — Local IndexedDB Storage & Sharpie-Bleed-Safe ID Layer
 *
 * Manages offline-first storage in IndexedDB (`BenchBuddyDB` / `parts`),
 * enforces the BenchBuddy Part schema, generates collision-free 4-character
 * Sharpie-safe IDs, and reports local storage usage.
 */

export const DB_NAME = 'BenchBuddyDB';
export const DB_VERSION = 1;
export const STORE_NAME = 'parts';

// Strictly excludes 0/O, 1/I/L, 2/Z, 5/S, 8/B to prevent Sharpie bleed ambiguity
export const SHARPIE_ALPHABET = '34679ACDEFGHJKMNPQRTUVWXY';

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

const SHARPIE_SET = new Set(SHARPIE_ALPHABET.split(''));
const CATEGORY_LOOKUP = new Map(CATEGORIES.map((c) => [c.toLowerCase(), c]));
const VERDICT_LOOKUP = new Map(VERDICTS.map((v) => [v.toUpperCase(), v]));

let dbPromise = null;

/**
 * Returns true iff `id` is a 4-character string (after trimming/uppercasing)
 * where every character belongs to `SHARPIE_ALPHABET`.
 * @param {unknown} id
 * @returns {boolean}
 */
export function isValidSharpieId(id) {
  if (typeof id !== 'string') return false;
  const normalized = id.trim().toUpperCase();
  if (normalized.length !== 4) return false;
  for (let i = 0; i < 4; i++) {
    if (!SHARPIE_SET.has(normalized[i])) return false;
  }
  return true;
}

/**
 * Uppercases `raw`, strips any character not in `SHARPIE_ALPHABET`,
 * and slices to at most 4 characters.
 * @param {unknown} raw
 * @returns {string}
 */
export function sanitizeSharpieId(raw) {
  if (raw === null || raw === undefined) return '';
  const upper = String(raw).toUpperCase();
  let out = '';
  for (let i = 0; i < upper.length && out.length < 4; i++) {
    const ch = upper[i];
    if (SHARPIE_SET.has(ch)) {
      out += ch;
    }
  }
  return out;
}

/**
 * Normalizes a string field safely.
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
 * Normalizes an image Data URL string without trimming valid base64 payloads unnecessarily.
 * @param {unknown} val
 * @returns {string}
 */
function normalizeDataUrl(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return trimmed;
}

/**
 * Normalizes quantity to a non-negative integer, defaulting to 1 when absent/invalid.
 * @param {unknown} val
 * @returns {number}
 */
function normalizeQuantity(val) {
  if (val === undefined || val === null || val === '') return 1;
  const num = Number(val);
  if (!Number.isFinite(num)) return 1;
  if (num < 0) return 0;
  return Math.floor(num);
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
 * Ensures a valid, complete Part object conforming strictly to the BenchBuddy schema.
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

  const id = typeof src.id === 'string' ? src.id.trim().toUpperCase() : '';

  return {
    id,
    createdAt,
    updatedAt,
    partName: normalizeText(src.partName),
    mainChip: normalizeText(src.mainChip),
    category,
    summary: normalizeText(src.summary),
    projectIdeas: normalizeText(src.projectIdeas),
    specsAndPinout: normalizeText(src.specsAndPinout),
    logicVoltageWarning: normalizeText(src.logicVoltageWarning),
    verdict,
    verdictReason: normalizeText(src.verdictReason),
    quantity: normalizeQuantity(src.quantity),
    clueUsed: normalizeText(src.clueUsed),
    personalNotes: normalizeText(src.personalNotes),
    frontImageDataUrl: normalizeDataUrl(src.frontImageDataUrl),
    backImageDataUrl: normalizeDataUrl(src.backImageDataUrl),
  };
}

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
 * Opens (and initializes/upgrades if needed) the `BenchBuddyDB` IndexedDB database.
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

      if (!store.indexNames.contains('createdAt')) {
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!store.indexNames.contains('updatedAt')) {
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!store.indexNames.contains('category')) {
        store.createIndex('category', 'category', { unique: false });
      }
      if (!store.indexNames.contains('verdict')) {
        store.createIndex('verdict', 'verdict', { unique: false });
      }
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
      reject(request.error || new Error('Failed to open BenchBuddyDB'));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('BenchBuddyDB open request was blocked by another tab'));
    };
  });

  return dbPromise;
}

/**
 * Returns all saved parts sorted by `createdAt` descending (newest first).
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
      const timeA = Date.parse(a.createdAt) || 0;
      const timeB = Date.parse(b.createdAt) || 0;
      if (timeB !== timeA) return timeB - timeA;
      return (b.createdAt || '').localeCompare(a.createdAt || '') || a.id.localeCompare(b.id);
    });
}

/**
 * Returns a single part by its uppercase Sharpie ID, or `null` if not found.
 * @param {string} id
 * @returns {Promise<object | null>}
 */
export async function getPart(id) {
  if (typeof id !== 'string') return null;
  const key = id.trim().toUpperCase();
  if (!key) return null;

  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const found = await requestToPromise(store.get(key));
  return found ? normalizePart(found) : null;
}

/**
 * Saves (inserts or updates) a single part record in IndexedDB.
 * Preserves existing `createdAt` on update, refreshes `updatedAt`, and
 * dispatches `benchbuddy:inventory-changed`.
 * @param {Record<string, any>} part
 * @returns {Promise<object>}
 */
export async function savePart(part) {
  const normalized = normalizePart(part);
  if (!normalized.id) {
    normalized.id = await generateUniqueSharpieId();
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

  dispatchInventoryChanged({ action: 'save', id: record.id });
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
  const prepared = [];
  const batchIds = new Set();

  for (const raw of list) {
    const normalized = normalizePart(raw);
    if (!normalized.id) {
      normalized.id = await generateUniqueSharpieId(batchIds);
    }
    batchIds.add(normalized.id);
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
 * Deletes a single part by uppercase ID and dispatches `benchbuddy:inventory-changed`.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deletePart(id) {
  if (typeof id !== 'string') return;
  const key = id.trim().toUpperCase();
  if (!key) return;

  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  store.delete(key);
  await transactionDone(tx);

  dispatchInventoryChanged({ action: 'delete', id: key });
}

/**
 * Clears all parts from IndexedDB and dispatches `benchbuddy:inventory-changed`.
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
 * Returns a Set of all existing uppercase Sharpie IDs in IndexedDB.
 * @returns {Promise<Set<string>>}
 */
export async function getExistingIds() {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const keys = await requestToPromise(store.getAllKeys());
  return new Set(keys.map((k) => String(k).trim().toUpperCase()));
}

/**
 * Generates a single random 4-character ID strictly from `SHARPIE_ALPHABET`
 * using rejection sampling with `crypto.getRandomValues` (falling back to `Math.random`).
 * @returns {string}
 */
function randomSharpieCandidate() {
  const alphabetLen = SHARPIE_ALPHABET.length;
  let id = '';

  if (
    typeof globalThis !== 'undefined' &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const limit = 256 - (256 % alphabetLen);
    const buf = new Uint8Array(8);
    while (id.length < 4) {
      globalThis.crypto.getRandomValues(buf);
      for (let i = 0; i < buf.length && id.length < 4; i++) {
        if (buf[i] < limit) {
          id += SHARPIE_ALPHABET[buf[i] % alphabetLen];
        }
      }
    }
    return id;
  }

  for (let i = 0; i < 4; i++) {
    id += SHARPIE_ALPHABET[Math.floor(Math.random() * alphabetLen)];
  }
  return id;
}

/**
 * Generates a random, collision-free 4-character Sharpie-safe ID.
 * Checks against both IndexedDB `getExistingIds()` and `excludeIds`.
 * @param {Iterable<string> | string} [excludeIds=[]]
 * @returns {Promise<string>}
 */
export async function generateUniqueSharpieId(excludeIds = []) {
  const blocked = new Set();

  if (typeof excludeIds === 'string') {
    const norm = excludeIds.trim().toUpperCase();
    if (norm) blocked.add(norm);
  } else if (excludeIds && typeof excludeIds[Symbol.iterator] === 'function') {
    for (const item of excludeIds) {
      if (typeof item === 'string' && item.trim()) {
        blocked.add(item.trim().toUpperCase());
      }
    }
  }

  if (typeof indexedDB !== 'undefined') {
    try {
      const existing = await getExistingIds();
      for (const id of existing) {
        blocked.add(id);
      }
    } catch {
      // Allow ID generation even if IndexedDB is unavailable in test environments
    }
  }

  const maxAttempts = 5000;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = randomSharpieCandidate();
    if (!blocked.has(candidate)) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique Sharpie ID: keyspace exhausted.');
}

/**
 * Computes exact UTF-8 byte usage across all stored parts & images and
 * queries `navigator.storage.estimate()` when available.
 * @returns {Promise<{ partCount: number, estimatedBytes: number, usageBytes: number | null, quotaBytes: number | null }>}
 */
export async function getStorageStats() {
  const parts = await getAllParts();
  const encoder = new TextEncoder();

  let estimatedBytes = 0;
  for (const part of parts) {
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
    estimatedBytes,
    usageBytes,
    quotaBytes,
  };
}
