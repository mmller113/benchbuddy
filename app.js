import {
  APP_VERSION,
  CATEGORIES,
  VERDICTS,
  STATUS_TAGS,
  getAllParts,
  getPart,
  savePart,
  deletePart,
  factoryResetAllData,
  getNextSequentialPartId,
  formatPartId,
  isValidPartId,
  sanitizePartIdInput,
  formatBinNumber,
  isValidBinNumber,
  getLastBin,
  setLastBin,
  getEffectiveStatus,
  getExistingIds,
  getStorageStats
} from './db.js';

import {
  filterAndSortForAiExport,
  generateInventoryMarkdown,
  downloadInventoryMarkdown,
  copyInventoryMarkdownToClipboard,
  downloadInventoryCsv
} from './export.js';

import {
  exportBackupZip,
  inspectBackupZip,
  importBackupZip
} from './backup.js';

import {
  compressImageFile,
  formatBytes,
  openPhotoLightbox
} from './camera.js';

import {
  PRESET_MODELS,
  DEFAULT_MODEL,
  getApiKey,
  setApiKey,
  hasApiKey,
  getModelConfig,
  setModelConfig,
  getSelectedModel,
  listAvailableModels,
  testGeminiConnection,
  analyzeBoardImages,
  VisionError
} from './vision.js';

// ============================================================================
// Icons
// ============================================================================

const ICONS = {
  chip: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>`,
  search: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  x: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
  help: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>`,
  backup: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  settings: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  camera: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
  gallery: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`,
  plus: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
  edit: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  trash: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  back: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`,
  sparkles: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`,
  fileText: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>`,
  copy: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  refresh: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
  bolt: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  download: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  upload: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  check: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  eye: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
  install: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/><path d="M12 7v6m0 0-2.5-2.5M12 13l2.5-2.5"/></svg>`,
  offline: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/><path d="M10.71 5.05A16 16 0 0 1 22.58 9"/><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`,
  warning: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
};

// ============================================================================
// Application State
// ============================================================================

const state = {
  parts: [],
  loading: true,
  view: 'home', // 'home' | 'scan' | 'detail'
  selectedPartId: null,

  // Home filters & sorting
  searchQuery: '',
  binFilter: 'ALL', // 'ALL' | '01'..'99'
  verdictFilter: 'ALL', // 'ALL' | 'KEEP' | 'MAYBE' | 'TOSS'
  categoryFilter: 'ALL',
  sortBy: 'bin-part', // 'bin-part' | 'part-asc' | 'newest'

  // Scan / Review / Edit draft
  scanStep: 'capture', // 'capture' | 'review'
  editOriginalId: null, // non-null when editing an existing saved part
  frontPhoto: null, // { dataUrl, width, height, byteSize }
  backPhoto: null,  // { dataUrl, width, height, byteSize }
  compressingSlot: null, // 'front' | 'back' | null
  clueInput: '',
  analyzing: false,
  analyzeError: null, // { code, message, hint }
  draft: null, // full editable v2 part draft
  editingIdMode: false,
  idInputRaw: '',
  idInputFeedback: '',
  saving: false,

  // Modals
  modal: null, // null | 'ai-export' | 'settings' | 'backup' | 'help' | 'confirm-delete'
  deleteTargetId: null,

  // AI Export modal state
  exportIncludeTossAndOut: false,
  exportBusy: false,

  // Settings modal state
  settingsShowKey: false,
  settingsKeyDraft: '',
  settingsPreset: DEFAULT_MODEL,
  settingsCustomModel: '',
  settingsLoadingModels: false,
  settingsAvailableModels: [], // [{ id, displayName, description }]
  settingsModelsStatus: null, // { ok, text, hint }
  settingsTesting: false,
  settingsTestResult: null, // { ok, text, hint }
  settingsConfirmReset: false,
  settingsResetKeepApiKey: true,
  settingsResetting: false,
  storageStats: null,

  // Backup modal state
  backupExporting: false,
  backupExportResult: null,
  backupInspecting: false,
  backupPendingFile: null,
  backupInspection: null,
  backupImporting: false,
  backupConfirmReplace: false,
  backupError: '',

  // PWA & Network state
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  canInstall: Boolean(typeof window !== 'undefined' && window.__benchbuddyInstallPrompt),
  swRegistration: null
};

// ============================================================================
// Security & Formatting Helpers
// ============================================================================

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeImageDataUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

function isCriticalVoltageText(text) {
  const s = String(text || '').toLowerCase();
  return /warning|caution|5v|4\.2v|level\s*shift|divider|damage|fry|unregulated|not\s+5v|not\s+3\.3v/.test(s);
}

function getStatusVisualMeta(part) {
  const effective = getEffectiveStatus(part);
  if (effective.startsWith('Out of Stock')) {
    return { label: effective, shortLabel: 'Out (0)', tone: 'out', isOut: true, isReserved: false };
  }
  if (effective === 'Reserved / In Project') {
    return { label: effective, shortLabel: 'Reserved', tone: 'reserved', isOut: false, isReserved: true };
  }
  return { label: 'Available', shortLabel: 'Available', tone: 'available', isOut: false, isReserved: false };
}

function createEmptyDraft(id, binNumber) {
  return {
    id,
    binNumber: formatBinNumber(binNumber),
    createdAt: '',
    updatedAt: '',
    partName: '',
    mainChip: '',
    category: 'Passive / Misc',
    interfaceBus: '',
    operatingVoltage: '',
    summary: '',
    projectIdeas: '',
    specsAndPinout: '',
    logicVoltageWarning: '',
    verdict: 'KEEP',
    verdictReason: '',
    quantity: 1,
    inUseCount: 0,
    statusTag: 'Available',
    clueUsed: '',
    personalNotes: '',
    frontImageDataUrl: '',
    backImageDataUrl: ''
  };
}

// ============================================================================
// Search, Dynamic Bin Pills & Physical Bag Order Sort Engine
// ============================================================================

function getPopulatedBins() {
  const map = new Map();
  for (const part of state.parts) {
    const bin = formatBinNumber(part.binNumber);
    map.set(bin, (map.get(bin) || 0) + 1);
  }
  return Array.from(map.entries())
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([bin, count]) => ({ bin, count }));
}

function parseSearchIntents(rawQuery) {
  const trimmed = rawQuery.trim();
  const binMatch = trimmed.match(/^(?:bin\s*#?|b)(\d{1,2})$/i);
  const binQuery = binMatch ? formatBinNumber(binMatch[1]) : '';

  const partMatch = trimmed.match(/^#?(\d{1,4})$/);
  const numericDigits = partMatch ? partMatch[1] : '';
  const paddedPartQuery = numericDigits && Number(numericDigits) >= 1 ? formatPartId(numericDigits) : '';

  return { trimmed, binQuery, numericDigits, paddedPartQuery };
}

function comparePartsBySortMode(a, b) {
  // When filtered to a specific Bin Pill, always maintain exact 0001 -> 9999 physical bag order
  if (state.binFilter !== 'ALL' || state.sortBy === 'part-asc') {
    const idDiff = Number(a.id) - Number(b.id);
    if (idDiff !== 0) return idDiff;
    return Number(formatBinNumber(a.binNumber)) - Number(formatBinNumber(b.binNumber));
  }

  if (state.sortBy === 'newest') {
    const ta = a.createdAt || '';
    const tb = b.createdAt || '';
    if (ta !== tb) return tb.localeCompare(ta);
    return Number(b.id) - Number(a.id);
  }

  // Default: 'bin-part' (Bin 01 -> 99, then Part #0001 -> #9999)
  const binDiff = Number(formatBinNumber(a.binNumber)) - Number(formatBinNumber(b.binNumber));
  if (binDiff !== 0) return binDiff;
  return Number(a.id) - Number(b.id);
}

function getFilteredParts() {
  const { trimmed, binQuery, numericDigits, paddedPartQuery } = parseSearchIntents(state.searchQuery);
  const qLower = trimmed.toLowerCase();
  const tokens = qLower ? qLower.split(/\s+/).filter(Boolean) : [];

  const matched = [];

  for (const part of state.parts) {
    const partBin = formatBinNumber(part.binNumber);
    if (state.binFilter !== 'ALL' && partBin !== state.binFilter) {
      continue;
    }
    if (state.verdictFilter !== 'ALL' && part.verdict !== state.verdictFilter) {
      continue;
    }
    if (state.categoryFilter !== 'ALL' && part.category !== state.categoryFilter) {
      continue;
    }

    if (!trimmed) {
      matched.push({ part, rank: 10 });
      continue;
    }

    const partIdStr = String(part.id || '');
    const partIdNumStr = String(Number(partIdStr) || '');
    let rank = -1;

    if (paddedPartQuery && partIdStr === paddedPartQuery) {
      rank = 0; // Exact numeric Part # match (e.g. "14" or "0014" -> "#0014")
    } else if (binQuery && partBin === binQuery) {
      rank = 1; // Explicit bin search (e.g. "bin 2", "b02")
    } else if (numericDigits && (partIdStr.includes(numericDigits) || partIdNumStr.startsWith(numericDigits))) {
      rank = 2; // Partial numeric Part # match
    } else {
      const effectiveStatus = getEffectiveStatus(part);
      const binTags = `bin ${partBin} bin ${Number(partBin)} b${partBin} b${Number(partBin)} #${partIdStr} ${partIdStr}`;
      const primaryText = `${part.partName || ''} ${part.mainChip || ''}`.toLowerCase();
      const fullText = [
        binTags,
        primaryText,
        part.category || '',
        part.interfaceBus || '',
        part.operatingVoltage || '',
        part.verdict || '',
        part.verdictReason || '',
        effectiveStatus,
        part.summary || '',
        part.specsAndPinout || '',
        part.logicVoltageWarning || '',
        part.projectIdeas || '',
        part.clueUsed || '',
        part.personalNotes || ''
      ]
        .join(' ')
        .toLowerCase();

      if (tokens.every((tok) => fullText.includes(tok))) {
        rank = tokens.every((tok) => primaryText.includes(tok)) ? 3 : 4;
      }
    }

    if (rank >= 0) {
      matched.push({ part, rank });
    }
  }

  matched.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return comparePartsBySortMode(a.part, b.part);
  });

  return matched.map((item) => item.part);
}

function getVerdictCounts() {
  const counts = { ALL: 0, KEEP: 0, MAYBE: 0, TOSS: 0 };
  for (const part of state.parts) {
    if (state.binFilter !== 'ALL' && formatBinNumber(part.binNumber) !== state.binFilter) {
      continue;
    }
    if (state.categoryFilter !== 'ALL' && part.category !== state.categoryFilter) {
      continue;
    }
    counts.ALL += 1;
    if (counts[part.verdict] !== undefined) {
      counts[part.verdict] += 1;
    }
  }
  return counts;
}

// ============================================================================
// Toast & Offline Banner Helpers
// ============================================================================

let toastCounter = 0;

function showToast(message, { type = 'info', duration = 3400, actionLabel = '', onAction = null } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const id = `bb-toast-${++toastCounter}`;
  const el = document.createElement('div');
  el.id = id;
  el.className = `bb-toast bb-toast--${type}`;
  el.setAttribute('role', 'status');

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  el.appendChild(textSpan);

  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bb-btn bb-btn-primary bb-btn-sm';
    btn.style.minHeight = '36px';
    btn.style.padding = '0.25rem 0.7rem';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      onAction();
      el.remove();
    });
    el.appendChild(btn);
  }

  root.appendChild(el);

  if (duration > 0) {
    window.setTimeout(() => {
      el.remove();
    }, duration);
  }
}

function renderOfflineBanner() {
  const banner = document.getElementById('offline-banner');
  if (!banner) return;

  if (state.isOnline) {
    banner.className = 'hidden';
    banner.innerHTML = '';
  } else {
    banner.className = '';
    banner.innerHTML = `${ICONS.offline} <span>Offline Mode — Bin search, stock updates, manual entry, AI Export (.md) &amp; .zip backup work locally. AI Scan needs internet.</span>`;
  }
}

// ============================================================================
// Core Data & Navigation Actions
// ============================================================================

async function loadInventory({ preserveSearchFocus = false } = {}) {
  try {
    state.parts = await getAllParts();
    // If active bin filter no longer has any parts, gracefully reset to ALL
    if (
      state.binFilter !== 'ALL' &&
      !state.parts.some((p) => formatBinNumber(p.binNumber) === state.binFilter)
    ) {
      state.binFilter = 'ALL';
    }
  } catch (err) {
    console.error('Failed to load inventory:', err);
    showToast('Could not read local IndexedDB inventory.', { type: 'error' });
  } finally {
    state.loading = false;
  }

  if (preserveSearchFocus && state.view === 'home') {
    updateHomeDynamicSections();
  } else {
    renderApp();
  }
}

function goHome() {
  state.view = 'home';
  state.selectedPartId = null;
  state.editOriginalId = null;
  state.analyzing = false;
  state.analyzeError = null;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function openScanView() {
  state.view = 'scan';
  state.scanStep = 'capture';
  state.editOriginalId = null;
  state.frontPhoto = null;
  state.backPhoto = null;
  state.compressingSlot = null;
  state.clueInput = '';
  state.analyzing = false;
  state.analyzeError = null;
  state.draft = null;
  state.editingIdMode = false;
  state.idInputRaw = '';
  state.idInputFeedback = '';
  state.saving = false;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function openManualEntry({ keepCapturedPhotos = false } = {}) {
  try {
    const nextId = await getNextSequentialPartId();
    const stickyBin = getLastBin();
    const draft = createEmptyDraft(nextId, stickyBin);

    if (keepCapturedPhotos) {
      draft.frontImageDataUrl = state.frontPhoto?.dataUrl || '';
      draft.backImageDataUrl = state.backPhoto?.dataUrl || '';
      draft.clueUsed = state.clueInput.trim();
    } else {
      state.frontPhoto = null;
      state.backPhoto = null;
      state.clueInput = '';
    }

    state.view = 'scan';
    state.scanStep = 'review';
    state.editOriginalId = null;
    state.analyzeError = null;
    state.draft = draft;
    state.editingIdMode = false;
    state.idInputRaw = nextId;
    state.idInputFeedback = '';
    state.saving = false;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'instant' });
  } catch (err) {
    showToast(err?.message || 'Could not assign next sequential Part #.', { type: 'error' });
  }
}

async function openPartDetail(partId) {
  const existing = state.parts.find((p) => p.id === partId) || (await getPart(partId));
  if (!existing) {
    showToast('Part not found.', { type: 'error' });
    goHome();
    return;
  }
  state.view = 'detail';
  state.selectedPartId = existing.id;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function openEditPart(partId) {
  const part = state.parts.find((p) => p.id === partId) || (await getPart(partId));
  if (!part) {
    showToast('Part not found.', { type: 'error' });
    return;
  }
  state.view = 'scan';
  state.scanStep = 'review';
  state.editOriginalId = part.id;
  state.frontPhoto = part.frontImageDataUrl
    ? { dataUrl: part.frontImageDataUrl, width: 0, height: 0, byteSize: 0 }
    : null;
  state.backPhoto = part.backImageDataUrl
    ? { dataUrl: part.backImageDataUrl, width: 0, height: 0, byteSize: 0 }
    : null;
  state.draft = {
    ...part,
    binNumber: formatBinNumber(part.binNumber),
    statusTag: part.statusTag === 'Reserved / In Project' ? 'Reserved / In Project' : 'Available'
  };
  state.editingIdMode = false;
  state.idInputRaw = part.id;
  state.idInputFeedback = '';
  state.saving = false;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

async function handleQuickQuantityChange(partId, delta) {
  const part = state.parts.find((p) => p.id === partId);
  if (!part) return;
  const currentQty = Number.isFinite(Number(part.quantity)) ? Number(part.quantity) : 1;
  const nextQty = Math.min(999, Math.max(0, currentQty + delta));
  if (nextQty === currentQty) return;
  try {
    await savePart({ ...part, quantity: nextQty });
    showToast(
      nextQty === 0
        ? `#${part.id} marked Out of Stock (0)`
        : `#${part.id} quantity updated to ${nextQty}`,
      { type: nextQty === 0 ? 'info' : 'success', duration: 2000 }
    );
  } catch (err) {
    showToast(`Failed to update quantity: ${err?.message || err}`, { type: 'error' });
  }
}

async function handleQuickStatusToggle(partId) {
  const part = state.parts.find((p) => p.id === partId);
  if (!part) return;
  if (Number(part.quantity) <= 0) {
    showToast(`#${part.id} is Out of Stock (Qty 0) — tap + to restock it.`, { type: 'info', duration: 2600 });
    return;
  }
  const nextStatus = part.statusTag === 'Reserved / In Project' ? 'Available' : 'Reserved / In Project';
  try {
    await savePart({ ...part, statusTag: nextStatus });
    showToast(`#${part.id} set to ${nextStatus}`, { type: 'success', duration: 2000 });
  } catch (err) {
    showToast(`Failed to update status: ${err?.message || err}`, { type: 'error' });
  }
}

async function handleInstallApp() {
  const promptEvent = window.__benchbuddyInstallPrompt;
  if (!promptEvent) {
    openModal('help');
    return;
  }
  try {
    promptEvent.prompt();
    const result = await promptEvent.userChoice;
    if (result?.outcome === 'accepted') {
      showToast('Installing BenchBuddy to your Home Screen!', { type: 'success' });
      window.__benchbuddyInstallPrompt = null;
      state.canInstall = false;
      renderApp();
      renderModal();
    }
  } catch (err) {
    console.warn('Install prompt error:', err);
  }
}

// ============================================================================
// Photo Capture, Gemini Analysis & Sequential Part # / Sticky Bin Logic
// ============================================================================

async function handlePhotoFileSelected(slot, file) {
  if (!file) return;
  state.compressingSlot = slot;
  state.analyzeError = null;
  renderApp();

  try {
    const compressed = await compressImageFile(file);
    if (slot === 'front') {
      state.frontPhoto = compressed;
      if (state.draft) state.draft.frontImageDataUrl = compressed.dataUrl;
    } else {
      state.backPhoto = compressed;
      if (state.draft) state.draft.backImageDataUrl = compressed.dataUrl;
    }
    showToast(
      `${slot === 'front' ? 'Front' : 'Back'} photo ready (${compressed.width}×${compressed.height} • ${formatBytes(compressed.byteSize)})`,
      { type: 'success', duration: 2400 }
    );
  } catch (err) {
    showToast(err?.message || 'Could not process image file.', { type: 'error', duration: 4200 });
  } finally {
    state.compressingSlot = null;
    renderApp();
  }
}

function clearPhotoSlot(slot) {
  if (slot === 'front') {
    state.frontPhoto = null;
    if (state.draft) state.draft.frontImageDataUrl = '';
  } else {
    state.backPhoto = null;
    if (state.draft) state.draft.backImageDataUrl = '';
  }
  renderApp();
}

function openSlotLightbox(slot) {
  const frontSrc = safeImageDataUrl(state.draft ? state.draft.frontImageDataUrl : state.frontPhoto?.dataUrl);
  const backSrc = safeImageDataUrl(state.draft ? state.draft.backImageDataUrl : state.backPhoto?.dataUrl);
  const locLabel = state.draft?.id ? `Bin ${formatBinNumber(state.draft.binNumber)} • #${state.draft.id} — ` : '';

  if (slot === 'front' && frontSrc) {
    openPhotoLightbox({
      src: frontSrc,
      caption: `${locLabel}Front of Board`,
      altSrc: backSrc,
      altCaption: backSrc ? `${locLabel}Back of Board` : ''
    });
  } else if (slot === 'back' && backSrc) {
    openPhotoLightbox({
      src: backSrc,
      caption: `${locLabel}Back of Board`,
      altSrc: frontSrc,
      altCaption: frontSrc ? `${locLabel}Front of Board` : ''
    });
  }
}

function openPartLightbox(part, side = 'front') {
  const frontSrc = safeImageDataUrl(part?.frontImageDataUrl);
  const backSrc = safeImageDataUrl(part?.backImageDataUrl);
  const label = `Bin ${formatBinNumber(part.binNumber)} • #${part.id} — ${part.partName || 'Board'}`;

  if (side === 'back' && backSrc) {
    openPhotoLightbox({
      src: backSrc,
      caption: `${label} (Back)`,
      altSrc: frontSrc,
      altCaption: frontSrc ? `${label} (Front)` : ''
    });
  } else if (frontSrc) {
    openPhotoLightbox({
      src: frontSrc,
      caption: `${label} (Front)`,
      altSrc: backSrc,
      altCaption: backSrc ? `${label} (Back)` : ''
    });
  } else if (backSrc) {
    openPhotoLightbox({
      src: backSrc,
      caption: `${label} (Back)`
    });
  }
}

async function handleAnalyzeWithGemini() {
  if (state.analyzing) return;

  if (!state.frontPhoto?.dataUrl) {
    showToast('Take or choose a Front photo of the board first.', { type: 'error' });
    return;
  }

  if (!hasApiKey()) {
    state.analyzeError = {
      code: 'MISSING_KEY',
      message: 'Add your free Google Gemini API key in Settings to enable AI board scanning.',
      hint: 'Your key stays 100% private in localStorage on this device.'
    };
    renderApp();
    return;
  }

  state.analyzing = true;
  state.analyzeError = null;
  renderApp();

  try {
    const result = await analyzeBoardImages({
      frontImageDataUrl: state.frontPhoto.dataUrl,
      backImageDataUrl: state.backPhoto?.dataUrl || '',
      clue: state.clueInput.trim()
    });

    const nextId = await getNextSequentialPartId();
    const stickyBin = getLastBin();

    state.draft = {
      ...createEmptyDraft(nextId, stickyBin),
      ...result,
      id: nextId,
      binNumber: stickyBin,
      quantity: 1,
      statusTag: 'Available',
      clueUsed: state.clueInput.trim(),
      personalNotes: '',
      frontImageDataUrl: state.frontPhoto.dataUrl,
      backImageDataUrl: state.backPhoto?.dataUrl || ''
    };
    state.scanStep = 'review';
    state.editingIdMode = false;
    state.idInputRaw = nextId;
    state.idInputFeedback = '';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    const isVisionErr = err instanceof VisionError || (err && typeof err.code === 'string');
    state.analyzeError = {
      code: isVisionErr ? err.code : 'API_ERROR',
      message: err?.message || 'Gemini could not analyze this photo right now.',
      hint: isVisionErr && err.hint ? err.hint : 'Check your connection or try entering the part manually.'
    };
    renderApp();
  } finally {
    state.analyzing = false;
    if (state.view === 'scan' && state.scanStep === 'capture') {
      renderApp();
    }
  }
}

function validateManualPartIdInput(rawValue) {
  const digits = sanitizePartIdInput(rawValue);
  state.idInputRaw = digits;

  if (!digits) {
    state.idInputFeedback = 'Enter 1–4 digits from 0001 to 9999.';
    return;
  }

  const padded = formatPartId(digits);
  if (!isValidPartId(padded)) {
    state.idInputFeedback = 'Part # must be between 0001 and 9999 (0000 is not valid).';
    return;
  }

  const duplicate = state.parts.find(
    (p) => p.id === padded && p.id !== state.editOriginalId
  );
  if (duplicate) {
    state.idInputFeedback = `Warning: #${padded} already exists ("${duplicate.partName || 'another part'}" in Bin ${formatBinNumber(duplicate.binNumber)}). Choose another number or saving will overwrite it.`;
  } else {
    state.idInputFeedback = `Valid Part #: #${padded}`;
  }

  if (state.draft) {
    state.draft.id = padded;
  }
}

function updateFilingPartIdDom() {
  const badge = document.getElementById('review-partnum-badge');
  if (badge && state.draft) {
    badge.textContent = `#${state.draft.id}`;
  }
  const micro = document.getElementById('review-partnum-micro');
  if (micro && state.draft) {
    micro.textContent = `#${state.draft.id}`;
  }
  const feedbackEl = document.getElementById('partnum-id-feedback');
  if (feedbackEl) {
    feedbackEl.textContent = state.idInputFeedback;
    const isGood = state.idInputFeedback.startsWith('Valid');
    const isWarn = state.idInputFeedback.startsWith('Warning') || state.idInputFeedback.includes('not valid');
    feedbackEl.style.color = isGood ? '#34d399' : isWarn ? '#fbbf24' : '#94a3b8';
  }
}

function stepDraftBin(delta) {
  if (!state.draft) return;
  const binInput = document.getElementById('draft-binNumber');
  const current = binInput ? Number.parseInt(binInput.value, 10) : Number.parseInt(state.draft.binNumber, 10);
  const safeCurr = Number.isFinite(current) ? current : 1;
  const next = formatBinNumber(Math.min(99, Math.max(1, safeCurr + delta)));
  state.draft.binNumber = next;
  if (binInput) binInput.value = next;
}

function syncDraftFromReviewDom() {
  if (!state.draft) return;
  const readVal = (id) => {
    const el = document.getElementById(id);
    return el ? el.value : undefined;
  };

  const fields = [
    ['draft-partName', 'partName'],
    ['draft-mainChip', 'mainChip'],
    ['draft-category', 'category'],
    ['draft-operatingVoltage', 'operatingVoltage'],
    ['draft-interfaceBus', 'interfaceBus'],
    ['draft-verdictReason', 'verdictReason'],
    ['draft-summary', 'summary'],
    ['draft-projectIdeas', 'projectIdeas'],
    ['draft-specsAndPinout', 'specsAndPinout'],
    ['draft-logicVoltageWarning', 'logicVoltageWarning'],
    ['draft-clueUsed', 'clueUsed'],
    ['draft-personalNotes', 'personalNotes']
  ];

  for (const [domId, key] of fields) {
    const val = readVal(domId);
    if (val !== undefined) state.draft[key] = val;
  }

  const binVal = readVal('draft-binNumber');
  if (binVal !== undefined) {
    state.draft.binNumber = formatBinNumber(binVal);
  }

  const qtyVal = readVal('draft-quantity');
  if (qtyVal !== undefined) {
    const parsed = Number.parseInt(qtyVal, 10);
    state.draft.quantity = Number.isFinite(parsed) ? Math.min(999, Math.max(0, parsed)) : 1;
  }
}

async function handleSaveDraft({ scanNext = false } = {}) {
  if (!state.draft || state.saving) return;
  syncDraftFromReviewDom();

  const candidateId = state.editingIdMode ? formatPartId(state.idInputRaw) : formatPartId(state.draft.id);
  if (!isValidPartId(candidateId)) {
    showToast('Part # must be a valid number from 0001 to 9999.', {
      type: 'error',
      duration: 4000
    });
    state.editingIdMode = true;
    renderApp();
    return;
  }

  const normalizedBin = formatBinNumber(state.draft.binNumber);
  if (!isValidBinNumber(normalizedBin)) {
    showToast('Bin number must be between 01 and 99.', { type: 'error' });
    return;
  }

  // Collision check against live IndexedDB when manually overriding ID
  const existingIds = await getExistingIds();
  const isCollision = existingIds.has(candidateId) && candidateId !== state.editOriginalId;
  if (isCollision && !state.editingIdMode) {
    // Only warn if they didn't explicitly acknowledge via manual edit
    const nextSafe = await getNextSequentialPartId();
    state.draft.id = nextSafe;
    state.idInputRaw = nextSafe;
    showToast(`#${candidateId} was already taken — updated to #${nextSafe}. Tap Save again to confirm.`, {
      type: 'info',
      duration: 4200
    });
    renderApp();
    return;
  }

  state.draft.id = candidateId;
  state.draft.binNumber = normalizedBin;

  if (!state.draft.partName.trim()) {
    state.draft.partName = state.draft.mainChip.trim() || `Unnamed Board (#${candidateId})`;
  }

  state.saving = true;
  renderApp();

  try {
    const oldId = state.editOriginalId;
    const saved = await savePart({
      ...state.draft,
      id: candidateId,
      binNumber: normalizedBin,
      partName: state.draft.partName.trim(),
      mainChip: state.draft.mainChip.trim(),
      interfaceBus: state.draft.interfaceBus.trim(),
      operatingVoltage: state.draft.operatingVoltage.trim(),
      summary: state.draft.summary.trim(),
      projectIdeas: state.draft.projectIdeas.trim(),
      specsAndPinout: state.draft.specsAndPinout.trim(),
      logicVoltageWarning: state.draft.logicVoltageWarning.trim(),
      verdictReason: state.draft.verdictReason.trim(),
      clueUsed: state.draft.clueUsed.trim(),
      personalNotes: state.draft.personalNotes.trim(),
      statusTag: state.draft.statusTag === 'Reserved / In Project' ? 'Reserved / In Project' : 'Available',
      quantity: Math.min(999, Math.max(0, Number.parseInt(state.draft.quantity, 10) || 0))
    });

    setLastBin(saved.binNumber);

    // If editing an existing part and the user renamed its Part #, clean up the old key
    if (oldId && oldId !== saved.id) {
      await deletePart(oldId);
    }

    state.saving = false;
    showToast(`Saved Bin ${saved.binNumber} • #${saved.id}!`, { type: 'success' });

    if (scanNext) {
      openScanView();
    } else if (oldId) {
      state.selectedPartId = saved.id;
      state.view = 'detail';
      state.editOriginalId = null;
      await loadInventory();
    } else {
      state.view = 'home';
      state.editOriginalId = null;
      await loadInventory();
    }
  } catch (err) {
    state.saving = false;
    showToast(`Save failed: ${err?.message || err}`, { type: 'error', duration: 4200 });
    renderApp();
  }
}

// ============================================================================
// Modal Controllers (AI Export, Settings, Backup/Restore, Help, Delete)
// ============================================================================

async function openModal(modalName, { partId = null } = {}) {
  state.modal = modalName;
  state.deleteTargetId = partId;

  if (modalName === 'ai-export') {
    state.exportBusy = false;
    renderModal();
    return;
  }

  if (modalName === 'settings') {
    const cfg = getModelConfig();
    state.settingsKeyDraft = getApiKey();
    state.settingsShowKey = false;
    state.settingsCustomModel = cfg.customModel || '';
    const loadedMatchesCustom =
      cfg.preset === 'custom' &&
      cfg.customModel &&
      state.settingsAvailableModels.some((m) => m.id === cfg.customModel);
    state.settingsPreset = loadedMatchesCustom ? cfg.customModel : cfg.preset || DEFAULT_MODEL;
    state.settingsLoadingModels = false;
    state.settingsModelsStatus = null;
    state.settingsTesting = false;
    state.settingsTestResult = null;
    state.settingsConfirmReset = false;
    state.settingsResetKeepApiKey = true;
    state.settingsResetting = false;
    state.storageStats = null;
    renderModal();
    try {
      state.storageStats = await getStorageStats();
      if (state.modal === 'settings') renderModal();
    } catch {
      // Non-fatal
    }
    return;
  }

  if (modalName === 'backup') {
    state.backupExporting = false;
    state.backupExportResult = null;
    state.backupInspecting = false;
    state.backupPendingFile = null;
    state.backupInspection = null;
    state.backupImporting = false;
    state.backupConfirmReplace = false;
    state.backupError = '';
    state.storageStats = null;
    renderModal();
    try {
      state.storageStats = await getStorageStats();
      if (state.modal === 'backup') renderModal();
    } catch {
      // Non-fatal
    }
    return;
  }

  renderModal();
}

function closeModal() {
  state.modal = null;
  state.deleteTargetId = null;
  state.backupConfirmReplace = false;
  state.settingsConfirmReset = false;
  renderModal();
}

function resolveSettingsModelSelection(selectVal, customVal) {
  const builtInIds = new Set(
    PRESET_MODELS.filter((m) => m.id !== 'custom').map((m) => m.id)
  );
  const trimmedCustom = String(customVal || '').trim();

  if (selectVal === 'custom') {
    return {
      preset: 'custom',
      customModel: trimmedCustom,
      effectiveModel: trimmedCustom || DEFAULT_MODEL
    };
  }

  if (builtInIds.has(selectVal)) {
    return {
      preset: selectVal,
      customModel: trimmedCustom,
      effectiveModel: selectVal
    };
  }

  // Dynamically loaded model from "Active Models for Your Key"
  const loadedId = String(selectVal || '').trim() || DEFAULT_MODEL;
  return {
    preset: 'custom',
    customModel: loadedId,
    effectiveModel: loadedId
  };
}

async function handleSettingsLoadModels() {
  if (state.settingsLoadingModels) return;

  const keyInput = document.getElementById('settings-api-key');
  const presetSelect = document.getElementById('settings-model-preset');
  const customInput = document.getElementById('settings-custom-model');

  const keyVal = keyInput ? keyInput.value.trim() : state.settingsKeyDraft.trim();
  if (presetSelect) state.settingsPreset = presetSelect.value;
  if (customInput) state.settingsCustomModel = customInput.value.trim();
  state.settingsKeyDraft = keyVal;

  state.settingsLoadingModels = true;
  state.settingsModelsStatus = null;
  renderModal();

  try {
    const res = await listAvailableModels({ apiKey: keyVal || undefined });
    const models = Array.isArray(res?.models) ? res.models : [];
    state.settingsAvailableModels = models;

    if (models.length === 0) {
      state.settingsModelsStatus = {
        ok: false,
        text: 'No compatible Gemini Vision models were returned for this API key.',
        hint: 'Try selecting Custom Model Override... or check your Google AI Studio project.'
      };
    } else {
      if (
        state.settingsPreset === 'custom' &&
        state.settingsCustomModel &&
        models.some((m) => m.id === state.settingsCustomModel)
      ) {
        state.settingsPreset = state.settingsCustomModel;
      }
      state.settingsModelsStatus = {
        ok: true,
        text: `Loaded ${models.length} active model${models.length === 1 ? '' : 's'} for your API key.`,
        hint: 'Pick any model from "Active Models for Your Key" above, then tap Test Connection or Save Settings.'
      };
    }
  } catch (err) {
    state.settingsModelsStatus = {
      ok: false,
      text: err?.message || 'Could not load models for your API key.',
      hint: err?.hint || ''
    };
  } finally {
    state.settingsLoadingModels = false;
    if (state.modal === 'settings') renderModal();
  }
}

async function handleSettingsSave() {
  const keyInput = document.getElementById('settings-api-key');
  const presetSelect = document.getElementById('settings-model-preset');
  const customInput = document.getElementById('settings-custom-model');

  const keyVal = keyInput ? keyInput.value.trim() : state.settingsKeyDraft.trim();
  const selectVal = presetSelect ? presetSelect.value : state.settingsPreset;
  const customVal = customInput ? customInput.value.trim() : state.settingsCustomModel.trim();
  const resolved = resolveSettingsModelSelection(selectVal, customVal);

  setApiKey(keyVal);
  setModelConfig({ preset: resolved.preset, customModel: resolved.customModel });

  state.settingsKeyDraft = getApiKey();
  const cfg = getModelConfig();
  const loadedMatches =
    cfg.preset === 'custom' &&
    cfg.customModel &&
    state.settingsAvailableModels.some((m) => m.id === cfg.customModel);
  state.settingsPreset = loadedMatches ? cfg.customModel : cfg.preset;
  state.settingsCustomModel = cfg.customModel;

  if (hasApiKey() && state.analyzeError?.code === 'MISSING_KEY') {
    state.analyzeError = null;
  }

  showToast(
    hasApiKey()
      ? `Settings saved (${cfg.effectiveModel}).`
      : `Model saved (${cfg.effectiveModel}). API key cleared.`,
    { type: 'success' }
  );
  renderApp();
  renderModal();
}

function handleSettingsClearKey() {
  setApiKey('');
  state.settingsKeyDraft = '';
  state.settingsAvailableModels = [];
  state.settingsModelsStatus = null;
  state.settingsTestResult = null;
  showToast('Gemini API key removed from this device.', { type: 'info' });
  renderApp();
  renderModal();
}

async function handleSettingsTestConnection() {
  const keyInput = document.getElementById('settings-api-key');
  const presetSelect = document.getElementById('settings-model-preset');
  const customInput = document.getElementById('settings-custom-model');

  const keyVal = keyInput ? keyInput.value.trim() : state.settingsKeyDraft.trim();
  const selectVal = presetSelect ? presetSelect.value : state.settingsPreset;
  const customVal = customInput ? customInput.value.trim() : state.settingsCustomModel.trim();
  const resolved = resolveSettingsModelSelection(selectVal, customVal);

  state.settingsKeyDraft = keyVal;
  state.settingsPreset = selectVal;
  state.settingsCustomModel = resolved.customModel;

  const modelToTest = resolved.effectiveModel;

  state.settingsTesting = true;
  state.settingsTestResult = null;
  renderModal();

  try {
    const res = await testGeminiConnection({ apiKey: keyVal, model: modelToTest });
    setApiKey(keyVal);
    setModelConfig({ preset: resolved.preset, customModel: resolved.customModel });
    if (state.analyzeError?.code === 'MISSING_KEY' || state.analyzeError?.code === 'INVALID_KEY') {
      state.analyzeError = null;
    }
    state.settingsTestResult = {
      ok: true,
      text: `Connected to ${res.model} in ${res.latencyMs} ms! Key & model saved.`,
      hint: ''
    };
    renderApp();
  } catch (err) {
    state.settingsTestResult = {
      ok: false,
      text: err?.message || 'Connection test failed.',
      hint: err?.hint || ''
    };
  } finally {
    state.settingsTesting = false;
    if (state.modal === 'settings') renderModal();
  }
}

async function handleFactoryResetExecute() {
  if (state.settingsResetting) return;
  state.settingsResetting = true;
  renderModal();

  try {
    const keepKey = Boolean(state.settingsResetKeepApiKey);
    await factoryResetAllData({ keepApiKey: keepKey });

    if (!keepKey) {
      state.settingsKeyDraft = '';
      state.settingsAvailableModels = [];
      state.settingsModelsStatus = null;
    }

    state.searchQuery = '';
    state.binFilter = 'ALL';
    state.verdictFilter = 'ALL';
    state.categoryFilter = 'ALL';
    state.sortBy = 'bin-part';
    state.view = 'home';
    state.selectedPartId = null;

    closeModal();
    showToast('All local inventory wiped — ready to start fresh at Bin 01 • #0001!', {
      type: 'success',
      duration: 4200
    });
    await loadInventory();
  } catch (err) {
    state.settingsResetting = false;
    showToast(`Factory reset failed: ${err?.message || err}`, { type: 'error' });
    if (state.modal === 'settings') renderModal();
  }
}

async function handleAiCopyMarkdown() {
  if (state.exportBusy) return;
  state.exportBusy = true;
  renderModal();
  try {
    const res = await copyInventoryMarkdownToClipboard(state.parts, {
      includeTossAndOutOfStock: state.exportIncludeTossAndOut
    });
    showToast(
      `Copied ${res.includedCount} part${res.includedCount === 1 ? '' : 's'}! Paste directly into Gemini to plan a project.`,
      { type: 'success', duration: 4200 }
    );
  } catch (err) {
    showToast(err?.message || 'Could not copy Markdown to clipboard.', { type: 'error' });
  } finally {
    state.exportBusy = false;
    if (state.modal === 'ai-export') renderModal();
  }
}

function handleAiDownloadMarkdown() {
  try {
    const res = downloadInventoryMarkdown(state.parts, {
      includeTossAndOutOfStock: state.exportIncludeTossAndOut
    });
    showToast(`Downloaded ${res.filename} (${res.includedCount} parts)`, { type: 'success', duration: 3800 });
  } catch (err) {
    showToast(err?.message || 'Could not download Markdown file.', { type: 'error' });
  }
}

function handleAiDownloadCsv() {
  try {
    const res = downloadInventoryCsv(state.parts, {
      includeTossAndOutOfStock: state.exportIncludeTossAndOut
    });
    showToast(`Downloaded ${res.filename} (${res.includedCount} parts)`, { type: 'success', duration: 3800 });
  } catch (err) {
    showToast(err?.message || 'Could not download CSV file.', { type: 'error' });
  }
}

async function handleExportBackup() {
  if (state.backupExporting) return;
  state.backupExporting = true;
  state.backupError = '';
  state.backupExportResult = null;
  renderModal();

  try {
    const res = await exportBackupZip();
    state.backupExportResult = res;
    showToast(`Exported ${res.filename}`, { type: 'success', duration: 4000 });
  } catch (err) {
    state.backupError = err?.message || 'Failed to build backup .zip file.';
    showToast(state.backupError, { type: 'error' });
  } finally {
    state.backupExporting = false;
    if (state.modal === 'backup') renderModal();
  }
}

async function handleInspectBackupFile(file) {
  if (!file) return;
  state.backupInspecting = true;
  state.backupError = '';
  state.backupInspection = null;
  state.backupPendingFile = file;
  state.backupConfirmReplace = false;
  renderModal();

  try {
    const info = await inspectBackupZip(file);
    state.backupInspection = info;
  } catch (err) {
    state.backupPendingFile = null;
    state.backupError = err?.message || 'Could not read that .zip backup file.';
  } finally {
    state.backupInspecting = false;
    if (state.modal === 'backup') renderModal();
  }
}

async function handleExecuteImport(mode) {
  if (!state.backupPendingFile || state.backupImporting) return;

  if (mode === 'replace' && !state.backupConfirmReplace) {
    state.backupConfirmReplace = true;
    renderModal();
    return;
  }

  state.backupImporting = true;
  state.backupError = '';
  renderModal();

  try {
    const result = await importBackupZip(state.backupPendingFile, mode);
    state.storageStats = await getStorageStats();
    state.backupPendingFile = null;
    state.backupInspection = null;
    state.backupConfirmReplace = false;

    const summary =
      mode === 'replace'
        ? `Replaced inventory with ${result.importedCount} part${result.importedCount === 1 ? '' : 's'} (${result.imageCount} photos).`
        : `Merged ${result.importedCount} part${result.importedCount === 1 ? '' : 's'} (${result.addedCount} new, ${result.updatedCount} updated).`;

    showToast(summary, { type: 'success', duration: 4500 });
    closeModal();
    await loadInventory();
  } catch (err) {
    state.backupError = err?.message || 'Import failed.';
    showToast(state.backupError, { type: 'error' });
    state.backupImporting = false;
    if (state.modal === 'backup') renderModal();
  }
}

async function handleConfirmDelete() {
  const id = state.deleteTargetId;
  if (!id) return;
  try {
    await deletePart(id);
    closeModal();
    showToast(`Deleted #${id}`, { type: 'info' });
    if (state.view === 'detail' && state.selectedPartId === id) {
      goHome();
    } else {
      await loadInventory();
    }
  } catch (err) {
    showToast(`Delete failed: ${err?.message || err}`, { type: 'error' });
  }
}

// ============================================================================
// Rendering: Top Header
// ============================================================================

function renderHeaderHtml() {
  const apiReady = hasApiKey();
  const totalCount = state.parts.length;
  const countLabel = `${totalCount} ${totalCount === 1 ? 'part' : 'parts'}`;

  return `
    <header class="bb-header">
      <div class="bb-container bb-header-inner">
        <button type="button" class="bb-brand" data-action="go-home" aria-label="BenchBuddy v${escapeHtml(APP_VERSION)} Home">
          <span class="bb-brand-icon">${ICONS.chip}</span>
          <span>
            <span class="bb-brand-title-row">
              <span class="bb-brand-title">BenchBuddy</span>
              <span class="bb-version-pill">v${escapeHtml(APP_VERSION)}</span>
            </span>
            <span class="bb-brand-sub">
              <span class="bb-count-pill" id="header-part-count">${escapeHtml(countLabel)}</span>
            </span>
          </span>
        </button>

        <div class="bb-header-actions">
          ${state.canInstall ? `
            <button type="button" class="bb-install-pill" data-action="install-app" title="Install BenchBuddy as a standalone app">
              ${ICONS.install}
              <span>Install</span>
            </button>
          ` : ''}

          <button type="button" class="bb-ai-export-btn" data-action="open-ai-export" title="AI Export (.md) &amp; Copy for Gemini Project Planning" aria-label="AI Export Markdown">
            ${ICONS.fileText}
            <span class="bb-ai-export-label">AI Export (.md)</span>
          </button>

          <button type="button" class="bb-btn-icon" data-action="open-backup" title="ZIP Photo Vault Backup &amp; Restore" aria-label="ZIP Backup and Restore">
            ${ICONS.backup}
          </button>

          <button type="button" class="bb-btn-icon" data-action="open-help" title="BenchBuddy v2.0 Guide &amp; Help" aria-label="Help and Setup Guide">
            ${ICONS.help}
          </button>

          <button type="button" class="bb-btn-icon" data-action="open-settings" title="${apiReady ? 'Settings &amp; Model Selector' : 'Setup Required: Add Gemini API Key'}" aria-label="Settings">
            ${ICONS.settings}
            ${apiReady ? '' : '<span class="bb-pulse-dot" aria-hidden="true"></span>'}
          </button>
        </div>
      </div>
    </header>
  `;
}

// ============================================================================
// Rendering: Screen 1 — Inventory Home
// ============================================================================

function renderPartCardHtml(part) {
  const frontSrc = safeImageDataUrl(part.frontImageDataUrl);
  const binStr = formatBinNumber(part.binNumber);
  const qty = Number.isFinite(Number(part.quantity)) ? Number(part.quantity) : 1;
  const statusMeta = getStatusVisualMeta(part);

  return `
    <article class="bb-part-card" data-part-id="${escapeHtml(part.id)}">
      <div class="bb-part-card-click" data-action="open-detail" data-part-id="${escapeHtml(part.id)}" role="button" tabindex="0" aria-label="Open Bin ${escapeHtml(binStr)} Part #${escapeHtml(part.id)} ${escapeHtml(part.partName)}">
        <div class="bb-part-card-media">
          ${frontSrc
            ? `<img src="${frontSrc}" alt="${escapeHtml(part.partName || `#${part.id}`)}" class="bb-part-card-img" loading="lazy" />`
            : `<div class="bb-part-card-placeholder">${ICONS.chip}<span>No Photo</span></div>`}
          <div class="bb-part-card-overlay-top">
            <span class="bb-location-cluster">
              <span class="bb-bin-badge">BIN ${escapeHtml(binStr)}</span>
              <span class="bb-partnum-badge">#${escapeHtml(part.id)}</span>
            </span>
            <span class="bb-verdict bb-verdict--${escapeHtml(part.verdict)}">${escapeHtml(part.verdict)}</span>
          </div>
        </div>

        <div class="bb-part-card-body">
          <h3 class="bb-part-card-name">${escapeHtml(part.partName || 'Unnamed Component')}</h3>
          <p class="bb-part-card-chip">${escapeHtml(part.mainChip || 'Unknown / Discrete')}</p>

          ${part.operatingVoltage || part.interfaceBus ? `
            <div class="bb-spec-tags">
              ${part.operatingVoltage ? `<span class="bb-spec-tag bb-spec-tag--voltage" title="Operating Voltage">&#9889; ${escapeHtml(part.operatingVoltage)}</span>` : ''}
              ${part.interfaceBus ? `<span class="bb-spec-tag bb-spec-tag--bus" title="Interface / Bus">${escapeHtml(part.interfaceBus)}</span>` : ''}
            </div>
          ` : ''}

          <div class="bb-part-card-footer">
            <span class="bb-category-pill">${escapeHtml(part.category || 'Passive / Misc')}</span>
            <span class="bb-status-pill bb-status-pill--${statusMeta.tone}">${escapeHtml(statusMeta.label)}</span>
          </div>
        </div>
      </div>

      <div class="bb-part-card-quickbar" aria-label="Quick stock controls for #${escapeHtml(part.id)}">
        <div class="bb-card-stepper">
          <button type="button" class="bb-card-step-btn" data-action="card-qty-step" data-part-id="${escapeHtml(part.id)}" data-delta="-1" aria-label="Decrease quantity for #${escapeHtml(part.id)}">&minus;</button>
          <span class="bb-card-qty-label">Qty: ${qty}</span>
          <button type="button" class="bb-card-step-btn" data-action="card-qty-step" data-part-id="${escapeHtml(part.id)}" data-delta="1" aria-label="Increase quantity for #${escapeHtml(part.id)}">+</button>
        </div>
        <button
          type="button"
          class="bb-card-status-btn bb-card-status-btn--${statusMeta.tone}"
          data-action="card-toggle-status"
          data-part-id="${escapeHtml(part.id)}"
          title="Tap to toggle Available / Reserved"
        >
          ${escapeHtml(statusMeta.shortLabel)}
        </button>
      </div>
    </article>
  `;
}

function renderBinPillsHtml() {
  const bins = getPopulatedBins();
  const total = state.parts.length;

  const allPill = `
    <button
      type="button"
      class="bb-bin-pill ${state.binFilter === 'ALL' ? 'is-active' : ''}"
      data-action="set-bin-filter"
      data-bin="ALL"
      aria-pressed="${state.binFilter === 'ALL' ? 'true' : 'false'}"
    >
      <span>All Bins</span>
      <span class="bb-chip-count">${total}</span>
    </button>
  `;

  const binPills = bins
    .map(
      ({ bin, count }) => `
        <button
          type="button"
          class="bb-bin-pill ${state.binFilter === bin ? 'is-active' : ''}"
          data-action="set-bin-filter"
          data-bin="${escapeHtml(bin)}"
          aria-pressed="${state.binFilter === bin ? 'true' : 'false'}"
        >
          <span>Bin ${escapeHtml(bin)}</span>
          <span class="bb-chip-count">${count}</span>
        </button>
      `
    )
    .join('');

  return `${allPill}${binPills}`;
}

function renderVerdictChipsHtml() {
  const counts = getVerdictCounts();
  const options = [
    { id: 'ALL', label: 'All' },
    ...VERDICTS.map((v) => ({ id: v, label: v }))
  ];

  return options
    .map((opt) => {
      const active = state.verdictFilter === opt.id ? 'is-active' : '';
      const mod = opt.id !== 'ALL' ? `bb-chip--${opt.id}` : '';
      return `
        <button
          type="button"
          class="bb-chip ${mod} ${active}"
          data-action="set-verdict-filter"
          data-verdict="${escapeHtml(opt.id)}"
          aria-pressed="${state.verdictFilter === opt.id ? 'true' : 'false'}"
        >
          <span>${escapeHtml(opt.label)}</span>
          <span class="bb-chip-count">${counts[opt.id] ?? 0}</span>
        </button>
      `;
    })
    .join('');
}

function renderHomeResultsHtml() {
  if (state.loading) {
    return `<div class="bb-empty"><div class="bb-spinner bb-spinner--lg" style="margin:0 auto 0.75rem;color:#38bdf8;"></div><p style="margin:0;">Loading BenchBuddy v${escapeHtml(APP_VERSION)} inventory&hellip;</p></div>`;
  }

  if (state.parts.length === 0) {
    const apiReady = hasApiKey();
    return `
      <section class="bb-empty">
        <div class="bb-empty-icon">${ICONS.chip}</div>
        <h2>Ready for Part #0001 in Bin 01</h2>
        <p>
          Snap a photo of any mystery circuit board to get plain-English specs, 3.3V/5V warnings, a KEEP/MAYBE/TOSS verdict, and a sequential bag number ready to drop in your bin.
        </p>
        <div class="bb-empty-actions">
          <button type="button" class="bb-btn bb-btn-amber" data-action="open-scan">
            ${ICONS.camera}
            <span>Scan First Board</span>
          </button>
          ${!apiReady ? `
            <button type="button" class="bb-btn bb-btn-primary" data-action="open-settings">
              ${ICONS.settings}
              <span>Configure Gemini API Key</span>
            </button>
          ` : ''}
          <button type="button" class="bb-btn" data-action="open-backup">
            ${ICONS.upload}
            <span>Import .zip Backup</span>
          </button>
        </div>
      </section>
    `;
  }

  const filtered = getFilteredParts();

  if (filtered.length === 0) {
    return `
      <section class="bb-empty">
        <h2>No Matching Boards</h2>
        <p>Nothing matched your current Part #, Bin, search query, or filters.</p>
        <div class="bb-empty-actions">
          <button type="button" class="bb-btn bb-btn-primary" data-action="reset-filters">
            Clear Search &amp; Filters
          </button>
        </div>
      </section>
    `;
  }

  const activeFilters = Boolean(
    state.searchQuery.trim() ||
      state.binFilter !== 'ALL' ||
      state.verdictFilter !== 'ALL' ||
      state.categoryFilter !== 'ALL'
  );

  const sortNote =
    state.binFilter !== 'ALL'
      ? ` — Bin ${state.binFilter} physical bag order (#0001→#9999)`
      : state.searchQuery.trim()
        ? ' — Part # & Bin matches ranked first'
        : '';

  return `
    <div class="bb-results-meta">
      <span>Showing <strong>${filtered.length}</strong> of ${state.parts.length} board${state.parts.length === 1 ? '' : 's'}${escapeHtml(sortNote)}</span>
      ${activeFilters ? `<button type="button" class="bb-btn bb-btn-ghost bb-btn-sm" style="min-height:36px;padding:0.2rem 0.6rem;" data-action="reset-filters">Clear filters</button>` : ''}
    </div>
    <div class="bb-grid">
      ${filtered.map(renderPartCardHtml).join('')}
    </div>
  `;
}

function renderHomeViewHtml() {
  return `
    <main class="bb-main">
      <div class="bb-container">
        <section class="bb-toolbar" aria-label="Search, bin filters, and sorting">
          <div class="bb-search-wrap">
            <span class="bb-search-icon">${ICONS.search}</span>
            <input
              id="home-search-input"
              type="search"
              class="bb-search-input"
              value="${escapeHtml(state.searchQuery)}"
              placeholder="Search #0014, 14, bin 2, chip, 3.3V, I2C, notes..."
              autocomplete="off"
              spellcheck="false"
              enterkeyhint="search"
              aria-label="Search inventory by Part number, Bin, part name, chip, voltage, bus, or notes"
            />
            <button
              type="button"
              id="home-search-clear"
              class="bb-search-clear ${state.searchQuery ? '' : 'hidden'}"
              data-action="clear-search"
              aria-label="Clear search"
            >
              ${ICONS.x}
            </button>
          </div>

          <div class="bb-bin-bar" id="home-bin-pills" role="group" aria-label="Filter by Bin">
            ${renderBinPillsHtml()}
          </div>

          <div class="bb-filter-row">
            <div class="bb-chip-scroll" id="home-verdict-chips" role="group" aria-label="Filter by verdict">
              ${renderVerdictChipsHtml()}
            </div>

            <div class="bb-filter-selects">
              <select
                id="home-category-select"
                class="bb-select"
                aria-label="Filter by category"
              >
                <option value="ALL" ${state.categoryFilter === 'ALL' ? 'selected' : ''}>All Categories</option>
                ${CATEGORIES.map(
                  (cat) =>
                    `<option value="${escapeHtml(cat)}" ${state.categoryFilter === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`
                ).join('')}
              </select>

              <select
                id="home-sort-select"
                class="bb-select"
                aria-label="Sort inventory"
              >
                <option value="bin-part" ${state.sortBy === 'bin-part' ? 'selected' : ''}>Bin + Part # (01 • 0001→)</option>
                <option value="part-asc" ${state.sortBy === 'part-asc' ? 'selected' : ''}>Part # Ascending (0001→9999)</option>
                <option value="newest" ${state.sortBy === 'newest' ? 'selected' : ''}>Newest First</option>
              </select>
            </div>
          </div>
        </section>

        <div id="home-results">
          ${renderHomeResultsHtml()}
        </div>
      </div>
    </main>

    <div class="bb-fab-bar" aria-label="Add component actions">
      <button type="button" class="bb-btn bb-fab-secondary" data-action="open-manual" title="Add a part manually (works 100% offline)">
        ${ICONS.edit}
        <span>Manual Add</span>
      </button>
      <button type="button" class="bb-btn bb-fab-primary" data-action="open-scan">
        ${ICONS.plus}
        <span>Scan Board</span>
      </button>
    </div>
  `;
}

function updateHomeDynamicSections() {
  const countEl = document.getElementById('header-part-count');
  if (countEl) {
    const n = state.parts.length;
    countEl.textContent = `${n} ${n === 1 ? 'part' : 'parts'}`;
  }
  const clearBtn = document.getElementById('home-search-clear');
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !state.searchQuery);
  }
  const binsEl = document.getElementById('home-bin-pills');
  if (binsEl) {
    binsEl.innerHTML = renderBinPillsHtml();
  }
  const chipsEl = document.getElementById('home-verdict-chips');
  if (chipsEl) {
    chipsEl.innerHTML = renderVerdictChipsHtml();
  }
  const sortEl = document.getElementById('home-sort-select');
  if (sortEl) {
    sortEl.value = state.sortBy;
  }
  const resultsEl = document.getElementById('home-results');
  if (resultsEl) {
    resultsEl.innerHTML = renderHomeResultsHtml();
  }
}

// ============================================================================
// Rendering: Screen 2 — Scan & AI Triage (Step A: Capture, Step B: Filing)
// ============================================================================

function renderPhotoCaptureSlotHtml(slot, photo, { required = false } = {}) {
  const title = slot === 'front' ? 'Front of Board' : 'Back of Board';
  const badgeText = required ? 'Required for AI Scan' : 'Optional (Pinouts / Silkscreen)';
  const isCompressing = state.compressingSlot === slot;
  const src = safeImageDataUrl(photo?.dataUrl);
  const metaText =
    photo && photo.width && photo.height
      ? `${photo.width}×${photo.height} • ${formatBytes(photo.byteSize)}`
      : photo?.byteSize
        ? formatBytes(photo.byteSize)
        : 'Compressed JPEG';

  return `
    <div class="bb-photo-slot ${required ? 'bb-photo-slot--required' : ''}">
      <div class="bb-photo-slot-header">
        <div>
          <div class="bb-photo-slot-title">${title}</div>
          <div style="font-size:0.78rem;color:${required ? '#38bdf8' : '#94a3b8'};font-weight:600;">${badgeText}</div>
        </div>
        ${src ? `
          <button type="button" class="bb-btn bb-btn-ghost bb-btn-sm" style="min-height:40px;color:#fca5a5;" data-action="clear-photo" data-slot="${slot}">
            ${ICONS.x}
            <span>Clear</span>
          </button>
        ` : ''}
      </div>

      ${isCompressing ? `
        <div class="bb-capture-empty">
          <div class="bb-spinner bb-spinner--lg" style="color:#38bdf8;"></div>
          <span>Compressing macro photo (max 1600px)&hellip;</span>
        </div>
      ` : src ? `
        <div class="bb-photo-preview-box" data-action="zoom-slot" data-slot="${slot}" role="button" tabindex="0" aria-label="Tap to zoom ${title}">
          <img src="${src}" alt="${title} preview" />
          <span class="bb-photo-meta-badge">${escapeHtml(metaText)}</span>
          <span class="bb-photo-zoom-hint">Tap to Zoom</span>
        </div>
      ` : `
        <div class="bb-capture-empty">
          ${ICONS.camera}
          <span>${slot === 'front' ? 'Hold phone ~2–3 inches away so Macro Focus locks onto IC markings.' : 'Capture the underside if pin labels or model numbers are printed there.'}</span>
        </div>
      `}

      <input
        type="file"
        id="input-camera-${slot}"
        class="sr-only"
        accept="image/*"
        capture="environment"
        data-photo-slot="${slot}"
      />
      <input
        type="file"
        id="input-gallery-${slot}"
        class="sr-only"
        accept="image/*"
        data-photo-slot="${slot}"
      />

      <div class="bb-capture-actions">
        <button type="button" class="bb-btn ${src ? '' : 'bb-btn-primary'}" data-action="trigger-file" data-target="input-camera-${slot}" ${state.analyzing ? 'disabled' : ''}>
          ${ICONS.camera}
          <span>${src ? 'Retake' : 'Take Photo'}</span>
        </button>
        <button type="button" class="bb-btn" data-action="trigger-file" data-target="input-gallery-${slot}" ${state.analyzing ? 'disabled' : ''}>
          ${ICONS.gallery}
          <span>Gallery</span>
        </button>
      </div>
    </div>
  `;
}

function renderApiKeyHintBannerHtml(errorObj = null) {
  const isKeyIssue = !errorObj || errorObj.code === 'MISSING_KEY' || errorObj.code === 'INVALID_KEY';
  const title = errorObj
    ? errorObj.message
    : 'Gemini API Key Needed for AI Board Identification';

  return `
    <div class="bb-alert ${errorObj ? 'bb-alert--danger' : 'bb-alert--amber'}" style="margin-bottom:1rem;">
      <div style="font-weight:800;font-size:0.98rem;">${escapeHtml(title)}</div>
      ${errorObj?.hint ? `<div style="font-size:0.88rem;opacity:0.95;">${escapeHtml(errorObj.hint)}</div>` : ''}
      ${isKeyIssue ? `
        <ul style="margin:0.15rem 0 0;padding-left:1.15rem;font-size:0.86rem;display:flex;flex-direction:column;gap:0.25rem;">
          <li>Open <a class="bb-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> and sign in with Google.</li>
          <li>Click <strong>Create API key</strong> (free tier works great with Gemini 3.5 Flash-Lite).</li>
          <li>Tap <strong>Open Settings</strong> below and paste it — stored only on this device.</li>
        </ul>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.25rem;">
          <button type="button" class="bb-btn bb-btn-amber bb-btn-sm" data-action="open-settings">
            ${ICONS.settings}
            <span>Open Settings</span>
          </button>
          <button type="button" class="bb-btn bb-btn-sm" data-action="skip-ai-manual">
            ${ICONS.edit}
            <span>Skip AI — Enter Manually</span>
          </button>
        </div>
      ` : `
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.25rem;">
          <button type="button" class="bb-btn bb-btn-sm" data-action="open-settings">
            ${ICONS.settings}
            <span>Check Settings</span>
          </button>
          <button type="button" class="bb-btn bb-btn-sm" data-action="skip-ai-manual">
            ${ICONS.edit}
            <span>Skip AI — Enter Manually</span>
          </button>
        </div>
      `}
    </div>
  `;
}

function renderScanCaptureStepHtml() {
  const apiReady = hasApiKey();
  const canAnalyze = Boolean(state.frontPhoto?.dataUrl) && !state.analyzing && !state.compressingSlot;
  const selectedModel = getSelectedModel();
  const stickyBin = getLastBin();

  return `
    <main class="bb-main">
      <div class="bb-container bb-view-narrow">
        <div class="bb-subnav">
          <button type="button" class="bb-btn bb-btn-ghost" data-action="go-home">
            ${ICONS.back}
            <span>Inventory</span>
          </button>
          <h1 class="bb-subnav-title">Scan &amp; Triage Board</h1>
          <span class="bb-category-pill font-mono">Bin ${escapeHtml(stickyBin)} &bull; ${escapeHtml(selectedModel)}</span>
        </div>

        ${state.analyzeError ? renderApiKeyHintBannerHtml(state.analyzeError) : !apiReady ? renderApiKeyHintBannerHtml(null) : ''}

        <div class="bb-photo-grid">
          ${renderPhotoCaptureSlotHtml('front', state.frontPhoto, { required: true })}
          ${renderPhotoCaptureSlotHtml('back', state.backPhoto, { required: false })}
        </div>

        <section class="bb-panel">
          <div class="bb-field" style="margin-bottom:1rem;">
            <label class="bb-label" for="scan-clue-input">
              <span>Clue / Text on Bag (Optional)</span>
              <span style="font-size:0.76rem;color:#94a3b8;font-weight:500;">Voice dictation friendly</span>
            </label>
            <input
              id="scan-clue-input"
              type="text"
              class="bb-input"
              value="${escapeHtml(state.clueInput)}"
              placeholder="e.g., Bag sticker says GY-BME280 3.3V..."
              enterkeyhint="done"
              ${state.analyzing ? 'disabled' : ''}
            />
          </div>

          <button
            type="button"
            class="bb-btn bb-btn-amber"
            style="width:100%;min-height:56px;font-size:1.05rem;"
            data-action="analyze-gemini"
            ${canAnalyze ? '' : 'disabled'}
          >
            ${state.analyzing
              ? `<span class="bb-spinner" style="color:#0f172a;"></span><span>Reading chip markings &amp; pinouts&hellip;</span>`
              : `${ICONS.sparkles}<span>Analyze with Gemini</span>`}
          </button>

          <div style="text-align:center;margin-top:0.8rem;">
            <button type="button" class="bb-btn bb-btn-ghost bb-btn-sm" data-action="skip-ai-manual" ${state.analyzing ? 'disabled' : ''}>
              ${ICONS.edit}
              <span>Skip AI — Enter Manually</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  `;
}

function renderScanReviewStepHtml() {
  const d = state.draft;
  if (!d) return '';
  const isEditingExisting = Boolean(state.editOriginalId);
  const frontSrc = safeImageDataUrl(d.frontImageDataUrl);
  const backSrc = safeImageDataUrl(d.backImageDataUrl);
  const voltageCritical = isCriticalVoltageText(d.logicVoltageWarning);
  const currentBin = formatBinNumber(d.binNumber);
  const qty = Number.isFinite(Number(d.quantity)) ? Number(d.quantity) : 1;

  return `
    <main class="bb-main bb-main--sticky-footer">
      <div class="bb-container bb-view-narrow">
        <div class="bb-subnav">
          <button
            type="button"
            class="bb-btn bb-btn-ghost"
            data-action="${isEditingExisting ? 'cancel-edit' : 'back-to-capture'}"
          >
            ${ICONS.back}
            <span>${isEditingExisting ? 'Cancel' : 'Photos'}</span>
          </button>
          <h1 class="bb-subnav-title">${isEditingExisting ? `Edit #${escapeHtml(state.editOriginalId)}` : 'Label Bag, Choose Bin &amp; Save'}</h1>
          <span class="bb-verdict bb-verdict--${escapeHtml(d.verdict)}">${escapeHtml(d.verdict)}</span>
        </div>

        <!-- Physical Filing Top Banner: Giant Tap-Editable #0014 + Sticky Bin Stepper -->
        <section class="bb-filing-banner" aria-label="Physical bag number and bin assignment">
          <div class="bb-filing-part-col">
            <button
              type="button"
              id="review-partnum-badge"
              class="sharpie-badge sharpie-badge--hero bb-filing-part-btn"
              data-action="toggle-edit-id"
              title="Tap to manually edit the 4-digit Part #"
            >#${escapeHtml(d.id)}</button>

            <p class="bb-filing-microcopy">
              Write ONLY <strong id="review-partnum-micro" class="font-mono">#${escapeHtml(d.id)}</strong> on the bag (don't write the bin # on the bag so you can move bags between bins anytime).
            </p>

            <button type="button" class="bb-btn bb-btn-sm ${state.editingIdMode ? 'bb-btn-primary' : ''}" data-action="toggle-edit-id">
              ${ICONS.edit}
              <span>${state.editingIdMode ? 'Done Editing #' : 'Edit Part #'}</span>
            </button>

            ${state.editingIdMode ? `
              <div style="width:100%;max-width:320px;text-align:left;margin-top:0.25rem;">
                <label class="bb-label" for="partnum-manual-input" style="margin-bottom:0.35rem;">
                  <span>Manual 4-Digit Part # (0001–9999)</span>
                </label>
                <input
                  id="partnum-manual-input"
                  type="text"
                  inputmode="numeric"
                  class="bb-input bb-sharpie-input"
                  maxlength="4"
                  value="${escapeHtml(state.idInputRaw)}"
                  placeholder="0014"
                  autocomplete="off"
                />
                <div id="partnum-id-feedback" style="margin-top:0.4rem;font-size:0.83rem;font-weight:600;color:${state.idInputFeedback.startsWith('Valid') ? '#34d399' : '#fbbf24'};">
                  ${escapeHtml(state.idInputFeedback || 'Type 1–4 digits (auto-pads to 4 digits, e.g. 14 → 0014).')}
                </div>
              </div>
            ` : ''}
          </div>

          <div class="bb-filing-bin-col">
            <label class="bb-filing-bin-title" for="draft-binNumber">Sticky Bin # (01–99)</label>
            <div class="bb-bin-stepper">
              <button type="button" class="bb-bin-stepper-btn" data-action="draft-bin-step" data-delta="-1" aria-label="Previous bin">&minus;</button>
              <input
                id="draft-binNumber"
                type="text"
                inputmode="numeric"
                maxlength="2"
                class="bb-bin-stepper-input"
                value="${escapeHtml(currentBin)}"
                aria-label="Bin number"
              />
              <button type="button" class="bb-bin-stepper-btn" data-action="draft-bin-step" data-delta="1" aria-label="Next bin">+</button>
            </div>
            <div style="font-size:0.78rem;color:#94a3b8;text-align:center;">
              Remembered automatically for your next scan
            </div>
          </div>
        </section>

        <!-- Verdict Callout Banner -->
        <section class="bb-verdict-banner bb-verdict-banner--${escapeHtml(d.verdict)}">
          <div class="bb-panel-title" style="margin:0;">
            <span>Triage Verdict</span>
            <span style="font-size:0.75rem;font-weight:600;text-transform:none;letter-spacing:0;">Tap to override AI rating</span>
          </div>

          <div class="bb-segmented" role="group" aria-label="Verdict selector">
            ${VERDICTS.map(
              (v) => `
                <button
                  type="button"
                  class="bb-seg-btn bb-seg-btn--${v} ${d.verdict === v ? 'is-selected' : ''}"
                  data-action="set-draft-verdict"
                  data-verdict="${v}"
                  aria-pressed="${d.verdict === v ? 'true' : 'false'}"
                >${v}</button>
              `
            ).join('')}
          </div>

          <div class="bb-field">
            <label class="bb-label" for="draft-verdictReason">Verdict Reason (1 sentence)</label>
            <input
              id="draft-verdictReason"
              type="text"
              class="bb-input"
              value="${escapeHtml(d.verdictReason)}"
              placeholder="Why KEEP, MAYBE, or TOSS?"
            />
          </div>

          ${!isEditingExisting ? `
            <button type="button" class="bb-btn bb-btn-danger" data-action="discard-scan-next">
              ${ICONS.trash}
              <span>Tossed It — Discard &amp; Scan Next</span>
            </button>
          ` : ''}
        </section>

        <!-- Front & Back Photos (zoomable + replaceable) -->
        <section class="bb-panel">
          <div class="bb-panel-title">
            <span>Board Photos</span>
            <span style="font-size:0.76rem;text-transform:none;letter-spacing:0;">Tap photo to zoom silkscreen</span>
          </div>
          <div class="bb-photo-grid" style="margin-bottom:0;">
            ${renderPhotoCaptureSlotHtml('front', frontSrc ? { dataUrl: frontSrc, width: state.frontPhoto?.width || 0, height: state.frontPhoto?.height || 0, byteSize: state.frontPhoto?.byteSize || 0 } : null, { required: false })}
            ${renderPhotoCaptureSlotHtml('back', backSrc ? { dataUrl: backSrc, width: state.backPhoto?.width || 0, height: state.backPhoto?.height || 0, byteSize: state.backPhoto?.byteSize || 0 } : null, { required: false })}
          </div>
        </section>

        <!-- Editable v2 Component Specifications -->
        <section class="bb-panel">
          <div class="bb-panel-title"><span>Component Details (100% Editable)</span></div>

          <div class="bb-form-grid">
            <div class="bb-field">
              <label class="bb-label" for="draft-partName">Part Name</label>
              <input
                id="draft-partName"
                type="text"
                class="bb-input"
                value="${escapeHtml(d.partName)}"
                placeholder="e.g., TP4056 1S LiPo Battery Charger & Protection Module"
              />
            </div>

            <div class="bb-form-grid bb-form-grid-2">
              <div class="bb-field">
                <label class="bb-label" for="draft-mainChip">Main Chip / IC</label>
                <input
                  id="draft-mainChip"
                  type="text"
                  class="bb-input bb-input--mono"
                  value="${escapeHtml(d.mainChip)}"
                  placeholder="e.g., ESP32-C3, BME280, TP4056"
                />
              </div>

              <div class="bb-field">
                <label class="bb-label" for="draft-category">Category</label>
                <select id="draft-category" class="bb-select">
                  ${CATEGORIES.map(
                    (cat) =>
                      `<option value="${escapeHtml(cat)}" ${d.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`
                  ).join('')}
                </select>
              </div>
            </div>

            <div class="bb-form-grid bb-form-grid-2">
              <div class="bb-field">
                <label class="bb-label" for="draft-operatingVoltage">Operating Voltage</label>
                <input
                  id="draft-operatingVoltage"
                  type="text"
                  class="bb-input bb-input--mono"
                  value="${escapeHtml(d.operatingVoltage)}"
                  placeholder="e.g., 3.3V Only, 3.3V - 5V, 5V USB In -> 3.3V Out"
                />
              </div>

              <div class="bb-field">
                <label class="bb-label" for="draft-interfaceBus">Interface / Bus</label>
                <input
                  id="draft-interfaceBus"
                  type="text"
                  class="bb-input bb-input--mono"
                  value="${escapeHtml(d.interfaceBus)}"
                  placeholder="e.g., I2C, SPI, UART, GPIO / PWM, Power Only"
                />
              </div>
            </div>

            <div class="bb-form-grid bb-form-grid-2">
              <div class="bb-field">
                <label class="bb-label" for="draft-quantity">Quantity in Bag</label>
                <div class="bb-stepper" style="width:fit-content;">
                  <button type="button" class="bb-stepper-btn" data-action="draft-qty-step" data-delta="-1" aria-label="Decrease quantity">&minus;</button>
                  <input
                    id="draft-quantity"
                    type="number"
                    min="0"
                    max="999"
                    inputmode="numeric"
                    class="bb-stepper-val"
                    value="${qty}"
                  />
                  <button type="button" class="bb-stepper-btn" data-action="draft-qty-step" data-delta="1" aria-label="Increase quantity">+</button>
                </div>
              </div>

              <div class="bb-field">
                <span class="bb-label">Stock Status</span>
                <div class="bb-segmented-2" role="group" aria-label="Stock status">
                  ${STATUS_TAGS.map((tag) => {
                    const isAvail = tag === 'Available';
                    const selected = d.statusTag === tag;
                    return `
                      <button
                        type="button"
                        class="bb-seg-btn ${isAvail ? 'bb-seg-status--available' : 'bb-seg-status--reserved'} ${selected ? 'is-selected' : ''}"
                        data-action="set-draft-status"
                        data-status="${escapeHtml(tag)}"
                        aria-pressed="${selected ? 'true' : 'false'}"
                        style="font-size:0.8rem;letter-spacing:0.01em;font-family:var(--bb-font-sans);"
                      >${isAvail ? 'Available' : 'Reserved / In Project'}</button>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>

            <!-- Highlighted 3.3V / 5V Logic Voltage Warning -->
            <div class="bb-voltage-box ${voltageCritical ? 'bb-voltage-box--critical' : ''}">
              <label class="bb-voltage-title" for="draft-logicVoltageWarning">
                ${ICONS.bolt}
                <span>3.3V / 5V Logic &amp; Power Voltage Warning</span>
              </label>
              <textarea
                id="draft-logicVoltageWarning"
                class="bb-textarea"
                rows="2"
                placeholder="e.g., Safe for 3.3V ESP32, or WARNING: 5V logic output — use level shifter with 3.3V MCUs"
              >${escapeHtml(d.logicVoltageWarning)}</textarea>
            </div>

            <div class="bb-field">
              <label class="bb-label" for="draft-summary">Plain-English Summary</label>
              <textarea
                id="draft-summary"
                class="bb-textarea"
                rows="3"
                placeholder="What does this board do?"
              >${escapeHtml(d.summary)}</textarea>
            </div>

            <div class="bb-field">
              <label class="bb-label" for="draft-projectIdeas">Project Ideas</label>
              <textarea
                id="draft-projectIdeas"
                class="bb-textarea"
                rows="3"
                placeholder="Practical maker project uses for this module..."
              >${escapeHtml(d.projectIdeas)}</textarea>
            </div>

            <div class="bb-field">
              <label class="bb-label" for="draft-specsAndPinout">Key Specs &amp; Pinout</label>
              <textarea
                id="draft-specsAndPinout"
                class="bb-textarea bb-input--mono"
                rows="3"
                placeholder="Supply voltage, I2C address, SPI/UART bus, key header pins..."
              >${escapeHtml(d.specsAndPinout)}</textarea>
            </div>

            <div class="bb-form-grid bb-form-grid-2">
              <div class="bb-field">
                <label class="bb-label" for="draft-clueUsed">Bag Clue Used</label>
                <input
                  id="draft-clueUsed"
                  type="text"
                  class="bb-input"
                  value="${escapeHtml(d.clueUsed)}"
                  placeholder="Optional bag sticker text"
                />
              </div>

              <div class="bb-field">
                <label class="bb-label" for="draft-personalNotes">Personal Notes</label>
                <input
                  id="draft-personalNotes"
                  type="text"
                  class="bb-input"
                  value="${escapeHtml(d.personalNotes)}"
                  placeholder="e.g., Save for E-ink Bag Tag"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>

    <div class="bb-sticky-footer">
      <div class="bb-sticky-footer-inner">
        ${isEditingExisting ? `
          <button type="button" class="bb-btn" data-action="cancel-edit" ${state.saving ? 'disabled' : ''}>
            Cancel
          </button>
          <button type="button" class="bb-btn bb-btn-keep" data-action="save-done" ${state.saving ? 'disabled' : ''}>
            ${state.saving ? '<span class="bb-spinner"></span><span>Saving&hellip;</span>' : `${ICONS.check}<span>Save Changes</span>`}
          </button>
        ` : `
          <button type="button" class="bb-btn bb-btn-primary" data-action="save-done" ${state.saving ? 'disabled' : ''}>
            ${ICONS.check}
            <span>Save &amp; Done</span>
          </button>
          <button type="button" class="bb-btn bb-btn-amber" data-action="save-scan-next" ${state.saving ? 'disabled' : ''}>
            ${state.saving ? '<span class="bb-spinner" style="color:#0f172a;"></span><span>Saving&hellip;</span>' : `${ICONS.camera}<span>Save &amp; Scan Next</span>`}
          </button>
        `}
      </div>
    </div>
  `;
}

// ============================================================================
// Rendering: Screen 3 — Part Detail & Full-Screen Photo Inspector
// ============================================================================

function renderDetailViewHtml() {
  const part = state.parts.find((p) => p.id === state.selectedPartId);
  if (!part) {
    return `
      <main class="bb-main">
        <div class="bb-container bb-view-narrow">
          <div class="bb-empty">
            <h2>Part Not Found</h2>
            <p>This component may have been deleted or replaced by a backup import.</p>
            <button type="button" class="bb-btn bb-btn-primary" data-action="go-home">Back to Inventory</button>
          </div>
        </div>
      </main>
    `;
  }

  const frontSrc = safeImageDataUrl(part.frontImageDataUrl);
  const backSrc = safeImageDataUrl(part.backImageDataUrl);
  const binStr = formatBinNumber(part.binNumber);
  const qty = Number.isFinite(Number(part.quantity)) ? Number(part.quantity) : 1;
  const statusMeta = getStatusVisualMeta(part);
  const voltageCritical = isCriticalVoltageText(part.logicVoltageWarning);

  return `
    <main class="bb-main">
      <div class="bb-container bb-view-narrow">
        <div class="bb-subnav">
          <button type="button" class="bb-btn bb-btn-ghost" data-action="go-home">
            ${ICONS.back}
            <span>Inventory</span>
          </button>
          <div class="bb-detail-actions">
            <button type="button" class="bb-btn bb-btn-primary bb-btn-sm" data-action="edit-part" data-part-id="${escapeHtml(part.id)}">
              ${ICONS.edit}
              <span>Edit</span>
            </button>
            <button type="button" class="bb-btn bb-btn-danger bb-btn-sm" data-action="request-delete" data-part-id="${escapeHtml(part.id)}">
              ${ICONS.trash}
              <span>Delete</span>
            </button>
          </div>
        </div>

        <!-- Detail Hero Card: Dual BIN 02 • #0014 -->
        <section class="bb-detail-hero">
          <div class="bb-detail-hero-top">
            <div class="bb-location-cluster bb-location-cluster--hero" aria-label="Bin ${escapeHtml(binStr)} Part #${escapeHtml(part.id)}">
              <span class="bb-bin-badge">BIN ${escapeHtml(binStr)}</span>
              <span class="bb-partnum-badge">#${escapeHtml(part.id)}</span>
            </div>

            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.55rem;">
              <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;justify-content:flex-end;">
                <span class="bb-verdict bb-verdict--${escapeHtml(part.verdict)}">${escapeHtml(part.verdict)}</span>
                <span class="bb-category-pill">${escapeHtml(part.category || 'Passive / Misc')}</span>
              </div>
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;justify-content:flex-end;">
                <div class="bb-stepper" aria-label="Adjust quantity">
                  <button type="button" class="bb-stepper-btn" data-action="detail-qty-step" data-part-id="${escapeHtml(part.id)}" data-delta="-1" aria-label="Decrease quantity">&minus;</button>
                  <span class="bb-stepper-val" style="display:inline-flex;align-items:center;justify-content:center;">Qty ${qty}</span>
                  <button type="button" class="bb-stepper-btn" data-action="detail-qty-step" data-part-id="${escapeHtml(part.id)}" data-delta="1" aria-label="Increase quantity">+</button>
                </div>
                <button
                  type="button"
                  class="bb-card-status-btn bb-card-status-btn--${statusMeta.tone}"
                  style="min-height:48px;padding:0.45rem 0.85rem;font-size:0.84rem;"
                  data-action="detail-toggle-status"
                  data-part-id="${escapeHtml(part.id)}"
                >
                  ${escapeHtml(statusMeta.label)}
                </button>
              </div>
            </div>
          </div>

          <div>
            <h1 class="bb-detail-title">${escapeHtml(part.partName || 'Unnamed Component')}</h1>
            <p class="bb-detail-chip">${escapeHtml(part.mainChip || 'Unknown / Discrete')}</p>

            ${part.operatingVoltage || part.interfaceBus ? `
              <div class="bb-spec-tags" style="margin-top:0.65rem;">
                ${part.operatingVoltage ? `<span class="bb-spec-tag bb-spec-tag--voltage" style="font-size:0.82rem;padding:0.25rem 0.65rem;">&#9889; ${escapeHtml(part.operatingVoltage)}</span>` : ''}
                ${part.interfaceBus ? `<span class="bb-spec-tag bb-spec-tag--bus" style="font-size:0.82rem;padding:0.25rem 0.65rem;">Bus: ${escapeHtml(part.interfaceBus)}</span>` : ''}
              </div>
            ` : ''}

            ${part.verdictReason ? `
              <p style="margin:0.7rem 0 0;font-size:0.94rem;color:#e2e8f0;padding:0.6rem 0.8rem;border-radius:0.6rem;background:rgba(15,23,42,0.55);border:1px solid var(--bb-border);">
                <strong style="color:${part.verdict === 'KEEP' ? '#34d399' : part.verdict === 'TOSS' ? '#f87171' : '#fbbf24'};">${escapeHtml(part.verdict)}:</strong>
                ${escapeHtml(part.verdictReason)}
              </p>
            ` : ''}
          </div>
        </section>

        <!-- Photos (Front & Back tappable to open zoom lightbox) -->
        ${frontSrc || backSrc ? `
          <section class="bb-panel">
            <div class="bb-panel-title">
              <span>Board Photos</span>
              <span style="font-size:0.76rem;text-transform:none;letter-spacing:0;">Tap to inspect pin labels full-screen</span>
            </div>
            <div class="bb-photo-grid" style="margin-bottom:0;">
              ${frontSrc ? `
                <div class="bb-photo-preview-box" data-action="zoom-part-photo" data-part-id="${escapeHtml(part.id)}" data-side="front" role="button" tabindex="0" aria-label="Zoom Front photo">
                  <img src="${frontSrc}" alt="Front of ${escapeHtml(part.partName || `#${part.id}`)}" />
                  <span class="bb-photo-meta-badge">Front</span>
                  <span class="bb-photo-zoom-hint">Tap to Zoom</span>
                </div>
              ` : ''}
              ${backSrc ? `
                <div class="bb-photo-preview-box" data-action="zoom-part-photo" data-part-id="${escapeHtml(part.id)}" data-side="back" role="button" tabindex="0" aria-label="Zoom Back photo">
                  <img src="${backSrc}" alt="Back of ${escapeHtml(part.partName || `#${part.id}`)}" />
                  <span class="bb-photo-meta-badge">Back</span>
                  <span class="bb-photo-zoom-hint">Tap to Zoom</span>
                </div>
              ` : ''}
            </div>
          </section>
        ` : ''}

        <!-- Highlighted 3.3V / 5V Logic Voltage Warning -->
        ${part.logicVoltageWarning ? `
          <section class="bb-voltage-box ${voltageCritical ? 'bb-voltage-box--critical' : ''}" style="margin-bottom:1rem;">
            <div class="bb-voltage-title">
              ${ICONS.bolt}
              <span>3.3V / 5V Logic &amp; Power Voltage Warning</span>
            </div>
            <p class="bb-detail-section-text" style="color:#fef3c7;">${escapeHtml(part.logicVoltageWarning)}</p>
          </section>
        ` : ''}

        <section class="bb-panel">
          <div class="bb-panel-title"><span>Plain-English Summary</span></div>
          <p class="bb-detail-section-text">${escapeHtml(part.summary || 'No summary added yet.')}</p>
        </section>

        <section class="bb-panel">
          <div class="bb-panel-title"><span>Key Specs &amp; Pinout</span></div>
          <p class="bb-detail-section-text font-mono" style="font-size:0.9rem;color:#e0f2fe;">${escapeHtml(part.specsAndPinout || 'No pinout notes recorded.')}</p>
        </section>

        <section class="bb-panel">
          <div class="bb-panel-title"><span>Project Ideas</span></div>
          <p class="bb-detail-section-text">${escapeHtml(part.projectIdeas || 'No project ideas recorded yet.')}</p>
        </section>

        ${part.personalNotes || part.clueUsed ? `
          <section class="bb-panel">
            <div class="bb-panel-title"><span>Notes &amp; Bag Clue</span></div>
            ${part.personalNotes ? `<p class="bb-detail-section-text" style="margin-bottom:${part.clueUsed ? '0.65rem' : '0'};"><strong style="color:#f8fafc;">Personal Notes:</strong> ${escapeHtml(part.personalNotes)}</p>` : ''}
            ${part.clueUsed ? `<p class="bb-detail-section-text"><strong style="color:#f8fafc;">Bag Clue Used:</strong> ${escapeHtml(part.clueUsed)}</p>` : ''}
          </section>
        ` : ''}

        <div style="font-size:0.78rem;color:#64748b;display:flex;flex-wrap:wrap;justify-content:space-between;gap:0.5rem;padding:0 0.25rem;">
          <span>Added: ${escapeHtml(formatDateTime(part.createdAt) || '—')}</span>
          <span>Updated: ${escapeHtml(formatDateTime(part.updatedAt) || '—')}</span>
        </div>
      </div>
    </main>
  `;
}

// ============================================================================
// Rendering: Modals (AI Export, Settings, Backup, Help, Delete Confirmation)
// ============================================================================

function renderStorageSummaryHtml() {
  const stats = state.storageStats;
  const partCount = stats ? stats.partCount : state.parts.length;
  const binCount = stats ? stats.binCount : getPopulatedBins().length;
  const approxSize = stats ? formatBytes(stats.estimatedBytes) : 'Calculating...';
  const quotaNote =
    stats && stats.quotaBytes
      ? `Browser storage: ${formatBytes(stats.usageBytes)} / ${formatBytes(stats.quotaBytes)}`
      : 'Stored locally in BenchBuddyDB_v2 IndexedDB on this device';

  return `
    <div class="bb-stats-row">
      <div class="bb-stat-box">
        <div class="bb-stat-label">Saved Boards</div>
        <div class="bb-stat-val">${partCount} <span style="font-size:0.78rem;font-weight:600;color:#94a3b8;">(${binCount} ${binCount === 1 ? 'bin' : 'bins'})</span></div>
      </div>
      <div class="bb-stat-box">
        <div class="bb-stat-label">Catalog Size</div>
        <div class="bb-stat-val">${escapeHtml(approxSize)}</div>
      </div>
    </div>
    <div style="font-size:0.78rem;color:#94a3b8;margin-top:-0.4rem;">${escapeHtml(quotaNote)}</div>
  `;
}

function renderAiExportModalHtml() {
  const filterInfo = filterAndSortForAiExport(state.parts, {
    includeTossAndOutOfStock: state.exportIncludeTossAndOut
  });
  const mdPreview = generateInventoryMarkdown(state.parts, {
    includeTossAndOutOfStock: state.exportIncludeTossAndOut
  });
  const previewText =
    mdPreview.markdown.length > 2600
      ? `${mdPreview.markdown.slice(0, 2600)}\n... (${mdPreview.charCount.toLocaleString('en-US')} total characters)`
      : mdPreview.markdown;

  return `
    <div class="bb-modal-backdrop" data-action="backdrop-close">
      <div class="bb-modal" role="dialog" aria-modal="true" aria-labelledby="modal-ai-export-title">
        <div class="bb-modal-header">
          <h2 class="bb-modal-title" id="modal-ai-export-title">${ICONS.sparkles}<span>AI Project-Planner Export (.md)</span></h2>
          <button type="button" class="bb-btn-icon" data-action="close-modal" aria-label="Close AI export">${ICONS.x}</button>
        </div>

        <div class="bb-modal-body">
          <div class="bb-alert bb-alert--info">
            <div style="font-weight:800;font-size:0.98rem;">
              ${filterInfo.includedCount} active part${filterInfo.includedCount === 1 ? '' : 's'} across ${filterInfo.binCount} bin${filterInfo.binCount === 1 ? '' : 's'}
            </div>
            <div style="font-size:0.86rem;opacity:0.95;">
              ${filterInfo.excludedCount > 0
                ? `${filterInfo.excludedCount} TOSS or Out-of-Stock item${filterInfo.excludedCount === 1 ? '' : 's'} excluded by default so AI only recommends usable stock.`
                : state.parts.length === 0
                  ? 'Scan or add boards first to build your AI project inventory.'
                  : 'All saved parts are included, sorted cleanly by Bin 01→99 and Part #0001→9999.'}
            </div>
          </div>

          <label class="bb-checkbox-row" for="ai-export-include-toss">
            <input
              id="ai-export-include-toss"
              type="checkbox"
              ${state.exportIncludeTossAndOut ? 'checked' : ''}
            />
            <span>Include TOSS / Out-of-Stock items</span>
          </label>

          <div style="display:flex;flex-direction:column;gap:0.6rem;">
            <button
              type="button"
              class="bb-btn bb-btn-amber"
              style="width:100%;min-height:54px;font-size:1rem;"
              data-action="ai-copy-md"
              ${state.exportBusy ? 'disabled' : ''}
            >
              ${ICONS.copy}
              <span>Copy Inventory for AI Chat</span>
            </button>

            <button
              type="button"
              class="bb-btn bb-btn-primary"
              style="width:100%;"
              data-action="ai-download-md"
            >
              ${ICONS.download}
              <span>Download my_parts_inventory.md</span>
            </button>

            <button
              type="button"
              class="bb-btn"
              style="width:100%;"
              data-action="ai-download-csv"
            >
              ${ICONS.fileText}
              <span>Download .CSV (Excel)</span>
            </button>
          </div>

          <details class="bb-md-preview-details">
            <summary>
              <span>Preview Markdown (${mdPreview.filename})</span>
              <span class="font-mono" style="font-size:0.76rem;color:#94a3b8;">${mdPreview.charCount.toLocaleString('en-US')} chars</span>
            </summary>
            <pre class="bb-md-preview-pre">${escapeHtml(previewText)}</pre>
          </details>

          <div style="font-size:0.82rem;color:#94a3b8;line-height:1.5;">
            <strong style="color:#e2e8f0;">Tip:</strong> Paste or upload into Gemini and ask:
            <em>"I want to build a battery-powered E-ink weather display — which exact Bin &amp; Part # bags should I pull, how do they wire safely (3.3V/5V), and what do I still need to buy?"</em>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderModelSelectOptionsHtml() {
  const loaded = Array.isArray(state.settingsAvailableModels) ? state.settingsAvailableModels : [];
  const customPreset = PRESET_MODELS.find((m) => m.id === 'custom') || {
    id: 'custom',
    label: 'Custom Model Override...'
  };

  if (loaded.length === 0) {
    return PRESET_MODELS.map(
      (m) =>
        `<option value="${escapeHtml(m.id)}" ${state.settingsPreset === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
    ).join('');
  }

  const loadedIds = new Set(loaded.map((m) => m.id));
  const activeOptions = loaded
    .map((m) => {
      const display =
        m.displayName && m.displayName.trim().toLowerCase() !== m.id.trim().toLowerCase()
          ? `${m.displayName} (${m.id})`
          : m.id;
      return `<option value="${escapeHtml(m.id)}" ${state.settingsPreset === m.id ? 'selected' : ''}>${escapeHtml(display)}</option>`;
    })
    .join('');

  const remainingPresets = PRESET_MODELS.filter((m) => m.id !== 'custom' && !loadedIds.has(m.id));
  const presetGroup =
    remainingPresets.length > 0
      ? `<optgroup label="Built-in Presets">${remainingPresets
          .map(
            (m) =>
              `<option value="${escapeHtml(m.id)}" ${state.settingsPreset === m.id ? 'selected' : ''}>${escapeHtml(m.label)}</option>`
          )
          .join('')}</optgroup>`
      : '';

  const customOption = `<optgroup label="Manual Entry"><option value="custom" ${state.settingsPreset === 'custom' ? 'selected' : ''}>${escapeHtml(customPreset.label)}</option></optgroup>`;

  return `<optgroup label="Active Models for Your Key">${activeOptions}</optgroup>${presetGroup}${customOption}`;
}

function renderSettingsModalHtml() {
  const showCustom = state.settingsPreset === 'custom';
  const hasSavedKey = hasApiKey();

  return `
    <div class="bb-modal-backdrop" data-action="backdrop-close">
      <div class="bb-modal" role="dialog" aria-modal="true" aria-labelledby="modal-settings-title">
        <div class="bb-modal-header">
          <h2 class="bb-modal-title" id="modal-settings-title">${ICONS.settings}<span>BenchBuddy v${escapeHtml(APP_VERSION)} Settings</span></h2>
          <button type="button" class="bb-btn-icon" data-action="close-modal" aria-label="Close settings">${ICONS.x}</button>
        </div>

        <div class="bb-modal-body">
          <div class="bb-field">
            <label class="bb-label" for="settings-api-key">
              <span>Google Gemini API Key</span>
              <span style="font-size:0.76rem;color:${hasSavedKey ? '#34d399' : '#fbbf24'};">${hasSavedKey ? 'Saved on device' : 'Not configured'}</span>
            </label>
            <div style="display:flex;gap:0.5rem;">
              <input
                id="settings-api-key"
                type="${state.settingsShowKey ? 'text' : 'password'}"
                class="bb-input bb-input--mono"
                value="${escapeHtml(state.settingsKeyDraft)}"
                placeholder="AIza..."
                autocomplete="off"
                spellcheck="false"
              />
              <button
                type="button"
                class="bb-btn-icon"
                data-action="toggle-show-key"
                aria-label="${state.settingsShowKey ? 'Hide API key' : 'Show API key'}"
                title="${state.settingsShowKey ? 'Hide API key' : 'Show API key'}"
              >
                ${state.settingsShowKey ? ICONS.eyeOff : ICONS.eye}
              </button>
            </div>
          </div>

          <div class="bb-alert bb-alert--info" style="font-size:0.86rem;">
            <div style="font-weight:700;">How to get a free Gemini API key:</div>
            <ol style="margin:0;padding-left:1.2rem;display:flex;flex-direction:column;gap:0.25rem;">
              <li>Visit <a class="bb-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> and sign in with your Google account.</li>
              <li>Click <strong>Create API key</strong> and copy the key string.</li>
              <li>Paste it above and tap <strong>Test Connection</strong>.</li>
            </ol>
            <div style="font-size:0.8rem;color:#bae6fd;">
              <strong>100% Private:</strong> Stored only on this device in <code>localStorage</code> and sent strictly to Google's Gemini API.
            </div>
          </div>

          <div class="bb-field">
            <label class="bb-label" for="settings-model-preset">
              <span>Gemini Vision Model</span>
              ${state.settingsAvailableModels.length > 0
                ? `<span style="font-size:0.75rem;color:#38bdf8;">${state.settingsAvailableModels.length} live models loaded</span>`
                : ''}
            </label>
            <div class="bb-model-picker-stack">
              <select id="settings-model-preset" class="bb-select">
                ${renderModelSelectOptionsHtml()}
              </select>
              <button
                type="button"
                class="bb-btn bb-btn-load-models"
                data-action="settings-load-models"
                ${state.settingsLoadingModels || state.settingsTesting ? 'disabled' : ''}
              >
                ${state.settingsLoadingModels
                  ? '<span class="bb-spinner"></span><span>Loading active models&hellip;</span>'
                  : `${ICONS.refresh}<span>Load Models for My Key</span>`}
              </button>
              ${state.settingsModelsStatus ? `
                <div class="bb-model-status ${state.settingsModelsStatus.ok ? 'bb-model-status--ok' : 'bb-model-status--error'}" role="status">
                  <span>${escapeHtml(state.settingsModelsStatus.text)}</span>
                  ${state.settingsModelsStatus.hint ? `<span class="bb-model-status-hint">${escapeHtml(state.settingsModelsStatus.hint)}</span>` : ''}
                </div>
              ` : ''}
            </div>
          </div>

          ${showCustom ? `
            <div class="bb-field">
              <label class="bb-label" for="settings-custom-model">Custom Model Name</label>
              <input
                id="settings-custom-model"
                type="text"
                class="bb-input bb-input--mono"
                value="${escapeHtml(state.settingsCustomModel)}"
                placeholder="e.g., gemini-3.5-flash-lite"
                autocomplete="off"
                spellcheck="false"
              />
            </div>
          ` : ''}

          ${state.settingsTestResult ? `
            <div class="bb-alert ${state.settingsTestResult.ok ? 'bb-alert--success' : 'bb-alert--danger'}">
              <div style="font-weight:700;">${escapeHtml(state.settingsTestResult.text)}</div>
              ${state.settingsTestResult.hint ? `<div style="font-size:0.85rem;">${escapeHtml(state.settingsTestResult.hint)}</div>` : ''}
            </div>
          ` : ''}

          <div style="display:flex;flex-wrap:wrap;gap:0.55rem;">
            <button type="button" class="bb-btn bb-btn-primary" style="flex:1 1 140px;" data-action="settings-save">
              ${ICONS.check}
              <span>Save Settings</span>
            </button>
            <button type="button" class="bb-btn bb-btn-amber" style="flex:1 1 160px;" data-action="settings-test" ${state.settingsTesting ? 'disabled' : ''}>
              ${state.settingsTesting ? '<span class="bb-spinner" style="color:#0f172a;"></span><span>Testing&hellip;</span>' : `${ICONS.sparkles}<span>Test Connection</span>`}
            </button>
            ${hasSavedKey ? `
              <button type="button" class="bb-btn bb-btn-danger" data-action="settings-clear-key">
                Clear Key
              </button>
            ` : ''}
          </div>

          <hr class="bb-divider" />
          ${renderStorageSummaryHtml()}

          ${state.canInstall ? `
            <button type="button" class="bb-btn" data-action="install-app">
              ${ICONS.install}
              <span>Install BenchBuddy App on This Device</span>
            </button>
          ` : ''}

          <!-- Danger Zone: Double-Confirmed Factory Reset -->
          <section class="bb-danger-zone" aria-label="Danger Zone">
            <h3 class="bb-danger-zone-title">${ICONS.warning}<span>Danger Zone</span></h3>
            <p style="margin:0;font-size:0.86rem;color:#fecaca;">
              Wipe all local inventory records and photos on this device and restart sequential numbering at <strong>Bin 01 &bull; #0001</strong>. Export a <code>.zip</code> backup first if you want to keep anything.
            </p>

            ${!state.settingsConfirmReset ? `
              <button type="button" class="bb-btn bb-btn-danger" data-action="settings-request-reset">
                ${ICONS.trash}
                <span>Factory Reset / Wipe All Local Inventory</span>
              </button>
            ` : `
              <div class="bb-alert bb-alert--danger" style="margin-top:0.2rem;">
                <div style="font-weight:800;">Are you sure? This permanently erases ${state.parts.length} local part${state.parts.length === 1 ? '' : 's'}.</div>
                <label class="bb-checkbox-row" for="settings-reset-keep-key" style="background:rgba(15,23,42,0.55);border-color:rgba(239,68,68,0.45);">
                  <input
                    id="settings-reset-keep-key"
                    type="checkbox"
                    ${state.settingsResetKeepApiKey ? 'checked' : ''}
                  />
                  <span>Keep my Gemini API key</span>
                </label>
                <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                  <button type="button" class="bb-btn bb-btn-danger-solid" style="flex:1 1 200px;" data-action="settings-confirm-reset" ${state.settingsResetting ? 'disabled' : ''}>
                    ${state.settingsResetting ? '<span class="bb-spinner"></span><span>Wiping&hellip;</span>' : 'Yes, Wipe Everything &amp; Reset to #0001'}
                  </button>
                  <button type="button" class="bb-btn" data-action="settings-cancel-reset" ${state.settingsResetting ? 'disabled' : ''}>
                    Cancel
                  </button>
                </div>
              </div>
            `}
          </section>
        </div>
      </div>
    </div>
  `;
}

function renderBackupModalHtml() {
  const insp = state.backupInspection;

  return `
    <div class="bb-modal-backdrop" data-action="backdrop-close">
      <div class="bb-modal" role="dialog" aria-modal="true" aria-labelledby="modal-backup-title">
        <div class="bb-modal-header">
          <h2 class="bb-modal-title" id="modal-backup-title">${ICONS.backup}<span>Portable .zip Vault Backup &amp; Restore</span></h2>
          <button type="button" class="bb-btn-icon" data-action="close-modal" aria-label="Close backup dialog">${ICONS.x}</button>
        </div>

        <div class="bb-modal-body">
          ${renderStorageSummaryHtml()}

          <div class="bb-help-card">
            <h3>${ICONS.download}<span>Export Full Photo Backup (.zip)</span></h3>
            <p style="margin:0 0 0.75rem;">
              Bundles complete v2.0 <code>inventory.json</code> (bins, part numbers, stock status, voltage/bus specs) plus all Front/Back board photos in <code>/images/</code> for your Windows laptop or home mesh drive.
            </p>
            <button type="button" class="bb-btn bb-btn-primary" style="width:100%;" data-action="backup-export" ${state.backupExporting ? 'disabled' : ''}>
              ${state.backupExporting
                ? '<span class="bb-spinner" style="color:#082f49;"></span><span>Building .zip backup&hellip;</span>'
                : `${ICONS.download}<span>Export Full Backup (.zip)</span>`}
            </button>
            ${state.backupExportResult ? `
              <div class="bb-alert bb-alert--success" style="margin-top:0.75rem;font-size:0.86rem;">
                <div><strong>Downloaded:</strong> <span class="font-mono">${escapeHtml(state.backupExportResult.filename)}</span></div>
                <div>${state.backupExportResult.partCount} parts &bull; ${state.backupExportResult.imageCount} photos &bull; ${escapeHtml(formatBytes(state.backupExportResult.byteSize))}</div>
              </div>
            ` : ''}
          </div>

          <div class="bb-help-card">
            <h3>${ICONS.upload}<span>Import Backup (.zip)</span></h3>
            <p style="margin:0 0 0.75rem;">
              Choose any <code>BenchBuddy_v2_Backup_*.zip</code> file to inspect its contents before merging or mirroring onto this device.
            </p>

            <input
              type="file"
              id="backup-import-input"
              class="sr-only"
              accept=".zip,application/zip,application/x-zip-compressed"
            />
            <button
              type="button"
              class="bb-btn"
              style="width:100%;"
              data-action="trigger-file"
              data-target="backup-import-input"
              ${state.backupInspecting || state.backupImporting ? 'disabled' : ''}
            >
              ${state.backupInspecting
                ? '<span class="bb-spinner"></span><span>Inspecting .zip archive&hellip;</span>'
                : `${ICONS.upload}<span>Choose .zip Backup File</span>`}
            </button>

            ${state.backupError ? `
              <div class="bb-alert bb-alert--danger" style="margin-top:0.75rem;font-size:0.88rem;">
                ${escapeHtml(state.backupError)}
              </div>
            ` : ''}

            ${insp ? `
              <div class="bb-alert bb-alert--info" style="margin-top:0.85rem;">
                <div style="font-weight:800;font-size:0.96rem;">Backup Ready to Import</div>
                <div style="font-size:0.88rem;">
                  Found <strong>${insp.count}</strong> part${insp.count === 1 ? '' : 's'} and <strong>${insp.imageCount}</strong> photo${insp.imageCount === 1 ? '' : 's'}
                  ${insp.exportedAt ? `<br/><span style="opacity:0.85;">Exported: ${escapeHtml(formatDateTime(insp.exportedAt))}</span>` : ''}
                </div>

                ${state.backupConfirmReplace ? `
                  <div class="bb-alert bb-alert--danger" style="margin-top:0.25rem;">
                    <div style="font-weight:800;">Confirm Replace Entire Inventory?</div>
                    <div style="font-size:0.85rem;">
                      This will permanently erase the <strong>${state.parts.length}</strong> part${state.parts.length === 1 ? '' : 's'} currently on this device and replace them with the <strong>${insp.count}</strong> part${insp.count === 1 ? '' : 's'} in this backup.
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                      <button type="button" class="bb-btn bb-btn-danger-solid bb-btn-sm" data-action="backup-import-replace" ${state.backupImporting ? 'disabled' : ''}>
                        ${state.backupImporting ? '<span class="bb-spinner"></span><span>Replacing&hellip;</span>' : 'Yes, Wipe &amp; Replace All'}
                      </button>
                      <button type="button" class="bb-btn bb-btn-sm" data-action="backup-cancel-replace" ${state.backupImporting ? 'disabled' : ''}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ` : `
                  <div style="display:flex;flex-direction:column;gap:0.55rem;margin-top:0.25rem;">
                    <button type="button" class="bb-btn bb-btn-keep" data-action="backup-import-merge" ${state.backupImporting ? 'disabled' : ''}>
                      ${state.backupImporting ? '<span class="bb-spinner"></span><span>Importing&hellip;</span>' : `${ICONS.check}<span>Merge / Update (Keep Newer Local Scans)</span>`}
                    </button>
                    <button type="button" class="bb-btn bb-btn-danger" data-action="backup-import-replace" ${state.backupImporting ? 'disabled' : ''}>
                      ${ICONS.trash}
                      <span>Replace Entire Inventory (Clean Mirror)</span>
                    </button>
                  </div>
                `}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderHelpModalHtml() {
  return `
    <div class="bb-modal-backdrop" data-action="backdrop-close">
      <div class="bb-modal" role="dialog" aria-modal="true" aria-labelledby="modal-help-title">
        <div class="bb-modal-header">
          <h2 class="bb-modal-title" id="modal-help-title">${ICONS.help}<span>BenchBuddy v${escapeHtml(APP_VERSION)} Quick-Start Guide</span></h2>
          <button type="button" class="bb-btn-icon" data-action="close-modal" aria-label="Close help">${ICONS.x}</button>
        </div>

        <div class="bb-modal-body">
          <div class="bb-help-card">
            <h3>1. Sequential #0001 Bag + Sticky Bin 01 Filing</h3>
            <ul>
              <li><strong>Write ONLY the 4-digit number</strong> (<code>#0001</code>, <code>#0002</code>, <code>#0014</code>) on each anti-static bag in Sharpie — <strong>never write the bin # on the bag</strong> so you can reorganize bags into new bins anytime without relabeling!</li>
              <li><strong>Sticky Bins:</strong> Pick your current bin (<code>Bin 01</code>–<code>99</code>) once and BenchBuddy remembers it across back-to-back scans.</li>
              <li><strong>Always Drops at the Back:</strong> Deleted numbers are never backfilled (if you delete <code>#0004</code>, the next scan is still <code>#0019</code>) so bags stay in strict numerical order inside every bin.</li>
              <li><strong>1-Tap Stock Updates:</strong> Tap <code>-</code> / <code>+</code> or <code>Available</code> / <code>Reserved</code> right on any card when pulling parts for a build.</li>
            </ul>
          </div>

          <div class="bb-help-card">
            <h3>2. Plan Projects with Gemini (AI Export .md)</h3>
            <ol>
              <li>Tap <strong>AI Export (.md)</strong> in the top header.</li>
              <li>On your <strong>Pixel 9 Pro</strong>, tap <strong>Copy Inventory for AI Chat</strong> and paste directly into Gemini. On your <strong>Windows laptop</strong>, tap <strong>Download my_parts_inventory.md</strong> and attach it to a Gemini chat.</li>
              <li>Ask Gemini: <em>"I want to build a battery-powered E-ink weather display — which exact Bin &amp; Part # bags do I already own, check 3.3V/5V safety, and tell me what I still need to order."</em></li>
            </ol>
            <div style="margin-top:0.65rem;">
              <button type="button" class="bb-btn bb-btn-primary bb-btn-sm" data-action="open-ai-export">
                ${ICONS.fileText}
                <span>Open AI Export (.md)</span>
              </button>
            </div>
          </div>

          <div class="bb-help-card">
            <h3>3. Free Google Gemini API Key &amp; Live Models</h3>
            <ol>
              <li>Open <a class="bb-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> and click <strong>Create API key</strong>.</li>
              <li>Tap <strong>Settings (Gear)</strong>, paste your key, keep <strong>Gemini 3.5 Flash-Lite</strong> (or tap <strong>Load Models for My Key</strong> to see all active models on your account), and tap <strong>Test Connection</strong>.</li>
            </ol>
            <div style="margin-top:0.65rem;">
              <button type="button" class="bb-btn bb-btn-amber bb-btn-sm" data-action="open-settings">
                ${ICONS.settings}
                <span>Open Settings Now</span>
              </button>
            </div>
          </div>

          <div class="bb-help-card">
            <h3>4. Pixel 9 Pro Install &amp; Macro Focus Tips</h3>
            <ul>
              <li><strong>Install as App:</strong> Open BenchBuddy in Chrome &rarr; tap <strong>&vellip;</strong> &rarr; <strong>Add to Home screen</strong> &rarr; <strong>Install</strong>.</li>
              <li><strong>Macro Focus:</strong> Hold your Pixel 9 Pro <strong>2–3 inches</strong> above the board under bright bench light, wait for the yellow flower icon to lock onto tiny IC markings, tilt ~10–15&deg; to cut glare, and shoot the <strong>Back</strong> whenever pin labels are printed underneath.</li>
            </ul>
          </div>

          <div class="bb-help-card">
            <h3>5. Full .zip Photo Backups</h3>
            <p style="margin:0;">
              Tap the <strong>ZIP Backup</strong> icon to export <code>BenchBuddy_v2_Backup_YYYY-MM-DD_XXparts.zip</code> (full JSON + Front/Back JPEG photos) for your Windows laptop or home mesh network drive. Use <strong>Replace Entire Inventory</strong> on Windows to mirror your phone cleanly, or <strong>Merge / Update</strong> to combine changes.
            </p>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderConfirmDeleteModalHtml() {
  const part = state.parts.find((p) => p.id === state.deleteTargetId);
  const label = part
    ? `Bin ${formatBinNumber(part.binNumber)} • #${part.id} — ${part.partName}`
    : `#${state.deleteTargetId || 'this part'}`;

  return `
    <div class="bb-modal-backdrop" data-action="backdrop-close">
      <div class="bb-modal" style="max-width:460px;" role="dialog" aria-modal="true" aria-labelledby="modal-del-title">
        <div class="bb-modal-header">
          <h2 class="bb-modal-title" id="modal-del-title">${ICONS.trash}<span>Delete Component?</span></h2>
          <button type="button" class="bb-btn-icon" data-action="close-modal" aria-label="Cancel">${ICONS.x}</button>
        </div>

        <div class="bb-modal-body">
          <p style="margin:0;color:#cbd5e1;">
            Permanently remove <strong style="color:#f8fafc;">${escapeHtml(label)}</strong> and its saved photos from this device's inventory?
          </p>
          <p style="margin:0;font-size:0.84rem;color:#94a3b8;">
            Note: BenchBuddy will never auto-reuse this deleted number, so future scans keep dropping cleanly at the back of your bins.
          </p>
          <div style="display:flex;justify-content:flex-end;gap:0.6rem;">
            <button type="button" class="bb-btn" data-action="close-modal">Cancel</button>
            <button type="button" class="bb-btn bb-btn-danger-solid" data-action="confirm-delete">
              ${ICONS.trash}
              <span>Delete Permanently</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderModal() {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;

  if (!state.modal) {
    modalRoot.innerHTML = '';
    document.body.style.overflow = '';
    return;
  }

  document.body.style.overflow = 'hidden';

  if (state.modal === 'ai-export') {
    modalRoot.innerHTML = renderAiExportModalHtml();
  } else if (state.modal === 'settings') {
    modalRoot.innerHTML = renderSettingsModalHtml();
  } else if (state.modal === 'backup') {
    modalRoot.innerHTML = renderBackupModalHtml();
  } else if (state.modal === 'help') {
    modalRoot.innerHTML = renderHelpModalHtml();
  } else if (state.modal === 'confirm-delete') {
    modalRoot.innerHTML = renderConfirmDeleteModalHtml();
  }
}

// ============================================================================
// Master App Render
// ============================================================================

function renderApp() {
  const root = document.getElementById('app-root');
  if (!root) return;

  let bodyHtml = '';
  if (state.view === 'home') {
    bodyHtml = renderHomeViewHtml();
  } else if (state.view === 'scan') {
    bodyHtml = state.scanStep === 'review' ? renderScanReviewStepHtml() : renderScanCaptureStepHtml();
  } else if (state.view === 'detail') {
    bodyHtml = renderDetailViewHtml();
  }

  root.innerHTML = `${renderHeaderHtml()}${bodyHtml}`;
}

// ============================================================================
// Event Delegation (App Root, Modal Root & PWA Auto-Reload)
// ============================================================================

function attachEventListeners() {
  const appRoot = document.getElementById('app-root');
  const modalRoot = document.getElementById('modal-root');

  // Guarded Service Worker controllerchange auto-reload for seamless v1 -> v2.0 Pixel updates
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadControllerAtBoot && !window.__benchbuddySwReloading) {
        window.__benchbuddySwReloading = true;
        window.location.reload();
      }
    });
  }

  // Click delegation on #app-root
  appRoot?.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;

    switch (action) {
      case 'go-home':
        goHome();
        break;
      case 'install-app':
        handleInstallApp();
        break;
      case 'open-ai-export':
        openModal('ai-export');
        break;
      case 'open-help':
        openModal('help');
        break;
      case 'open-backup':
        openModal('backup');
        break;
      case 'open-settings':
        openModal('settings');
        break;
      case 'open-scan':
        openScanView();
        break;
      case 'open-manual':
        await openManualEntry({ keepCapturedPhotos: false });
        break;
      case 'skip-ai-manual':
        await openManualEntry({ keepCapturedPhotos: true });
        break;
      case 'clear-search': {
        state.searchQuery = '';
        const input = document.getElementById('home-search-input');
        if (input) {
          input.value = '';
          input.focus();
        }
        updateHomeDynamicSections();
        break;
      }
      case 'reset-filters': {
        state.searchQuery = '';
        state.binFilter = 'ALL';
        state.verdictFilter = 'ALL';
        state.categoryFilter = 'ALL';
        const input = document.getElementById('home-search-input');
        if (input) input.value = '';
        const catSelect = document.getElementById('home-category-select');
        if (catSelect) catSelect.value = 'ALL';
        updateHomeDynamicSections();
        break;
      }
      case 'set-bin-filter': {
        const nextBin = target.dataset.bin || 'ALL';
        state.binFilter = nextBin;
        if (nextBin !== 'ALL') {
          // Physical bag order 0001 -> 9999 inside the chosen bin
          state.sortBy = 'part-asc';
        }
        updateHomeDynamicSections();
        break;
      }
      case 'set-verdict-filter':
        state.verdictFilter = target.dataset.verdict || 'ALL';
        updateHomeDynamicSections();
        break;
      case 'open-detail':
        if (target.dataset.partId) openPartDetail(target.dataset.partId);
        break;
      case 'card-qty-step': {
        event.stopPropagation();
        const partId = target.dataset.partId;
        const delta = Number.parseInt(target.dataset.delta || '0', 10);
        if (partId && delta) {
          await handleQuickQuantityChange(partId, delta);
        }
        break;
      }
      case 'card-toggle-status': {
        event.stopPropagation();
        const partId = target.dataset.partId;
        if (partId) {
          await handleQuickStatusToggle(partId);
        }
        break;
      }
      case 'trigger-file': {
        const inputId = target.dataset.target;
        const fileEl = inputId ? document.getElementById(inputId) : null;
        if (fileEl) {
          fileEl.value = '';
          fileEl.click();
        }
        break;
      }
      case 'clear-photo':
        if (state.scanStep === 'review') syncDraftFromReviewDom();
        clearPhotoSlot(target.dataset.slot);
        break;
      case 'zoom-slot':
        openSlotLightbox(target.dataset.slot);
        break;
      case 'analyze-gemini':
        handleAnalyzeWithGemini();
        break;
      case 'back-to-capture':
        syncDraftFromReviewDom();
        state.scanStep = 'capture';
        renderApp();
        break;
      case 'cancel-edit':
        if (state.editOriginalId) {
          openPartDetail(state.editOriginalId);
        } else {
          goHome();
        }
        break;
      case 'toggle-edit-id':
        syncDraftFromReviewDom();
        state.editingIdMode = !state.editingIdMode;
        if (state.editingIdMode && state.draft) {
          state.idInputRaw = state.draft.id;
          state.idInputFeedback = 'Type 1–4 digits (auto-pads to 4 digits, e.g. 14 → 0014).';
        } else if (state.draft) {
          const padded = formatPartId(state.idInputRaw);
          if (isValidPartId(padded)) {
            state.draft.id = padded;
            state.idInputRaw = padded;
          }
        }
        renderApp();
        if (state.editingIdMode) {
          const inp = document.getElementById('partnum-manual-input');
          inp?.focus();
          inp?.select();
        }
        break;
      case 'draft-bin-step': {
        const delta = Number.parseInt(target.dataset.delta || '0', 10);
        if (delta) stepDraftBin(delta);
        break;
      }
      case 'set-draft-verdict':
        if (state.draft) {
          syncDraftFromReviewDom();
          state.draft.verdict = target.dataset.verdict || 'MAYBE';
          renderApp();
        }
        break;
      case 'set-draft-status':
        if (state.draft) {
          syncDraftFromReviewDom();
          state.draft.statusTag =
            target.dataset.status === 'Reserved / In Project' ? 'Reserved / In Project' : 'Available';
          renderApp();
        }
        break;
      case 'draft-qty-step': {
        if (!state.draft) break;
        const delta = Number.parseInt(target.dataset.delta || '0', 10);
        const qtyInput = document.getElementById('draft-quantity');
        const current = qtyInput ? Number.parseInt(qtyInput.value, 10) || 0 : Number(state.draft.quantity) || 0;
        const next = Math.min(999, Math.max(0, current + delta));
        state.draft.quantity = next;
        if (qtyInput) qtyInput.value = String(next);
        break;
      }
      case 'discard-scan-next':
        showToast('Discarded — Part # kept unused for the next good board!', { type: 'info', duration: 2400 });
        openScanView();
        break;
      case 'save-done':
        await handleSaveDraft({ scanNext: false });
        break;
      case 'save-scan-next':
        await handleSaveDraft({ scanNext: true });
        break;
      case 'edit-part':
        if (target.dataset.partId) openEditPart(target.dataset.partId);
        break;
      case 'request-delete':
        if (target.dataset.partId) openModal('confirm-delete', { partId: target.dataset.partId });
        break;
      case 'detail-qty-step': {
        const partId = target.dataset.partId;
        const delta = Number.parseInt(target.dataset.delta || '0', 10);
        if (partId && delta) {
          await handleQuickQuantityChange(partId, delta);
        }
        break;
      }
      case 'detail-toggle-status': {
        const partId = target.dataset.partId;
        if (partId) {
          await handleQuickStatusToggle(partId);
        }
        break;
      }
      case 'zoom-part-photo': {
        const part = state.parts.find((p) => p.id === target.dataset.partId);
        if (part) openPartLightbox(part, target.dataset.side || 'front');
        break;
      }
      default:
        break;
    }
  });

  // Keyboard support for clickable photo previews and cards (Enter/Space)
  appRoot?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest('[data-action="zoom-slot"], [data-action="zoom-part-photo"], [data-action="open-detail"]');
    if (!target) return;
    event.preventDefault();
    target.click();
  });

  // Input & change delegation on #app-root
  appRoot?.addEventListener('input', (event) => {
    const el = event.target;
    if (!el) return;

    if (el.id === 'home-search-input') {
      state.searchQuery = el.value;
      updateHomeDynamicSections();
      return;
    }

    if (el.id === 'scan-clue-input') {
      state.clueInput = el.value;
      return;
    }

    if (el.id === 'partnum-manual-input') {
      validateManualPartIdInput(el.value);
      if (el.value !== state.idInputRaw) {
        el.value = state.idInputRaw;
      }
      updateFilingPartIdDom();
      return;
    }

    if (el.id === 'draft-binNumber') {
      const cleaned = el.value.replace(/\D/g, '').slice(0, 2);
      if (el.value !== cleaned) el.value = cleaned;
      if (state.draft && cleaned) {
        state.draft.binNumber = formatBinNumber(cleaned);
      }
    }
  });

  appRoot?.addEventListener(
    'blur',
    (event) => {
      const el = event.target;
      if (!el) return;

      if (el.id === 'partnum-manual-input') {
        const padded = formatPartId(el.value);
        if (isValidPartId(padded)) {
          state.idInputRaw = padded;
          el.value = padded;
          validateManualPartIdInput(padded);
          updateFilingPartIdDom();
        }
        return;
      }

      if (el.id === 'draft-binNumber') {
        const formatted = formatBinNumber(el.value);
        el.value = formatted;
        if (state.draft) state.draft.binNumber = formatted;
      }
    },
    true
  );

  appRoot?.addEventListener('change', (event) => {
    const el = event.target;
    if (!el) return;

    if (el.id === 'home-category-select') {
      state.categoryFilter = el.value || 'ALL';
      updateHomeDynamicSections();
      return;
    }

    if (el.id === 'home-sort-select') {
      state.sortBy = el.value || 'bin-part';
      updateHomeDynamicSections();
      return;
    }

    if (el.dataset && el.dataset.photoSlot && el.files && el.files[0]) {
      if (state.scanStep === 'review') syncDraftFromReviewDom();
      handlePhotoFileSelected(el.dataset.photoSlot, el.files[0]);
    }
  });

  // Click delegation on #modal-root
  modalRoot?.addEventListener('click', async (event) => {
    if (event.target.dataset?.action === 'backdrop-close') {
      closeModal();
      return;
    }

    const target = event.target.closest('[data-action]');
    if (!target || target.dataset.action === 'backdrop-close') return;
    const action = target.dataset.action;

    switch (action) {
      case 'close-modal':
        closeModal();
        break;
      case 'open-settings':
        openModal('settings');
        break;
      case 'open-ai-export':
        openModal('ai-export');
        break;
      case 'install-app':
        handleInstallApp();
        break;
      case 'ai-copy-md':
        await handleAiCopyMarkdown();
        break;
      case 'ai-download-md':
        handleAiDownloadMarkdown();
        break;
      case 'ai-download-csv':
        handleAiDownloadCsv();
        break;
      case 'toggle-show-key': {
        const keyInput = document.getElementById('settings-api-key');
        if (keyInput) state.settingsKeyDraft = keyInput.value;
        state.settingsShowKey = !state.settingsShowKey;
        renderModal();
        break;
      }
      case 'settings-load-models':
        await handleSettingsLoadModels();
        break;
      case 'settings-save':
        await handleSettingsSave();
        break;
      case 'settings-clear-key':
        handleSettingsClearKey();
        break;
      case 'settings-test':
        await handleSettingsTestConnection();
        break;
      case 'settings-request-reset':
        state.settingsConfirmReset = true;
        renderModal();
        break;
      case 'settings-cancel-reset':
        state.settingsConfirmReset = false;
        renderModal();
        break;
      case 'settings-confirm-reset':
        await handleFactoryResetExecute();
        break;
      case 'backup-export':
        await handleExportBackup();
        break;
      case 'trigger-file': {
        const inputId = target.dataset.target;
        const fileEl = inputId ? document.getElementById(inputId) : null;
        if (fileEl) {
          fileEl.value = '';
          fileEl.click();
        }
        break;
      }
      case 'backup-import-merge':
        await handleExecuteImport('merge');
        break;
      case 'backup-import-replace':
        await handleExecuteImport('replace');
        break;
      case 'backup-cancel-replace':
        state.backupConfirmReplace = false;
        renderModal();
        break;
      case 'confirm-delete':
        await handleConfirmDelete();
        break;
      default:
        break;
    }
  });

  modalRoot?.addEventListener('input', (event) => {
    const el = event.target;
    if (!el) return;
    if (el.id === 'settings-api-key') {
      state.settingsKeyDraft = el.value;
    } else if (el.id === 'settings-custom-model') {
      state.settingsCustomModel = el.value;
    }
  });

  modalRoot?.addEventListener('change', (event) => {
    const el = event.target;
    if (!el) return;

    if (el.id === 'ai-export-include-toss') {
      state.exportIncludeTossAndOut = Boolean(el.checked);
      renderModal();
      return;
    }

    if (el.id === 'settings-reset-keep-key') {
      state.settingsResetKeepApiKey = Boolean(el.checked);
      return;
    }

    if (el.id === 'settings-model-preset') {
      const keyInput = document.getElementById('settings-api-key');
      if (keyInput) state.settingsKeyDraft = keyInput.value;
      state.settingsPreset = el.value;
      renderModal();
      return;
    }

    if (el.id === 'backup-import-input' && el.files && el.files[0]) {
      handleInspectBackupFile(el.files[0]);
    }
  });

  // Escape closes open modal
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.modal) {
      closeModal();
    }
  });

  // Custom BenchBuddy & Browser Lifecycle Events
  window.addEventListener('benchbuddy:inventory-changed', () => {
    loadInventory({ preserveSearchFocus: state.view === 'home' });
  });

  window.addEventListener('benchbuddy:install-available', () => {
    state.canInstall = Boolean(window.__benchbuddyInstallPrompt);
    renderApp();
    if (state.modal === 'settings') renderModal();
  });

  window.addEventListener('benchbuddy:sw-update', (event) => {
    state.swRegistration = event?.detail?.registration || null;
    showToast(`BenchBuddy v${APP_VERSION} update is ready.`, {
      type: 'info',
      duration: 0,
      actionLabel: 'Reload',
      onAction: () => {
        const waiting = state.swRegistration?.waiting;
        if (waiting) {
          waiting.postMessage({ type: 'SKIP_WAITING' });
          window.setTimeout(() => {
            if (!window.__benchbuddySwReloading) {
              window.__benchbuddySwReloading = true;
              window.location.reload();
            }
          }, 1000);
        } else {
          window.location.reload();
        }
      }
    });
  });

  const handleNetworkUpdate = () => {
    state.isOnline = navigator.onLine;
    renderOfflineBanner();
  };

  window.addEventListener('online', handleNetworkUpdate);
  window.addEventListener('offline', handleNetworkUpdate);
  window.addEventListener('benchbuddy:network-change', handleNetworkUpdate);
}

// ============================================================================
// Bootstrap
// ============================================================================

async function boot() {
  renderOfflineBanner();
  attachEventListeners();
  await loadInventory();
}

boot();
