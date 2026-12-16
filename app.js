import {
  CATEGORIES,
  VERDICTS,
  SHARPIE_ALPHABET,
  getAllParts,
  getPart,
  savePart,
  deletePart,
  generateUniqueSharpieId,
  isValidSharpieId,
  sanitizeSharpieId,
  getStorageStats
} from './db.js';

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
// Constants & Icons
// ============================================================================

const BANNED_SHARPIE_CHARS = ['0', 'O', '1', 'I', 'L', '2', 'Z', '5', 'S', '8', 'B'];
const BANNED_SHARPIE_SET = new Set(BANNED_SHARPIE_CHARS);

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
  refresh: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
  bolt: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  download: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  upload: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  check: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  eye: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
  install: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/><path d="M12 7v6m0 0-2.5-2.5M12 13l2.5-2.5"/></svg>`,
  offline: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/><path d="M10.71 5.05A16 16 0 0 1 22.58 9"/><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`
};

// ============================================================================
// Application State
// ============================================================================

const state = {
  parts: [],
  loading: true,
  view: 'home', // 'home' | 'scan' | 'detail'
  selectedPartId: null,

  // Home filters
  searchQuery: '',
  verdictFilter: 'ALL', // 'ALL' | 'KEEP' | 'MAYBE' | 'TOSS'
  categoryFilter: 'ALL',

  // Scan / Review / Edit draft
  scanStep: 'capture', // 'capture' | 'review'
  editOriginalId: null, // non-null when editing an existing saved part
  frontPhoto: null, // { dataUrl, width, height, byteSize }
  backPhoto: null,  // { dataUrl, width, height, byteSize }
  compressingSlot: null, // 'front' | 'back' | null
  clueInput: '',
  analyzing: false,
  analyzeError: null, // { code, message, hint }
  draft: null, // full editable part draft
  editingIdMode: false,
  idInputRaw: '',
  idInputFeedback: '',
  saving: false,

  // Modals
  modal: null, // null | 'settings' | 'backup' | 'help' | 'confirm-delete'
  deleteTargetId: null,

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

function createEmptyDraft(id) {
  return {
    id,
    createdAt: '',
    updatedAt: '',
    partName: '',
    mainChip: '',
    category: 'Passive / Misc',
    summary: '',
    projectIdeas: '',
    specsAndPinout: '',
    logicVoltageWarning: '',
    verdict: 'KEEP',
    verdictReason: '',
    quantity: 1,
    clueUsed: '',
    personalNotes: '',
    frontImageDataUrl: '',
    backImageDataUrl: ''
  };
}

// ============================================================================
// Search & Filter Engine (Sharpie ID Exact / Prefix Ranked First)
// ============================================================================

function getFilteredParts() {
  const rawQuery = state.searchQuery.trim();
  const qUpper = rawQuery.toUpperCase();
  const qLower = rawQuery.toLowerCase();
  const tokens = qLower ? qLower.split(/\s+/).filter(Boolean) : [];

  const matched = [];

  for (const part of state.parts) {
    if (state.verdictFilter !== 'ALL' && part.verdict !== state.verdictFilter) {
      continue;
    }
    if (state.categoryFilter !== 'ALL' && part.category !== state.categoryFilter) {
      continue;
    }

    if (!rawQuery) {
      matched.push({ part, rank: 10 });
      continue;
    }

    const idUpper = String(part.id || '').toUpperCase();
    let rank = -1;

    if (idUpper === qUpper) {
      rank = 0;
    } else if (idUpper.startsWith(qUpper)) {
      rank = 1;
    } else if (idUpper.includes(qUpper)) {
      rank = 2;
    } else {
      const primaryText = `${part.partName || ''} ${part.mainChip || ''}`.toLowerCase();
      const fullText = [
        idUpper.toLowerCase(),
        primaryText,
        part.category || '',
        part.verdict || '',
        part.verdictReason || '',
        part.summary || '',
        part.specsAndPinout || '',
        part.logicVoltageWarning || '',
        part.projectIdeas || '',
        part.clueUsed || '',
        part.personalNotes || ''
      ].join(' ').toLowerCase();

      const allTokensMatch = tokens.every((tok) => fullText.includes(tok));
      if (allTokensMatch) {
        rank = tokens.every((tok) => primaryText.includes(tok)) ? 3 : 4;
      }
    }

    if (rank >= 0) {
      matched.push({ part, rank });
    }
  }

  matched.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    const ta = a.part.createdAt || '';
    const tb = b.part.createdAt || '';
    return tb.localeCompare(ta);
  });

  return matched.map((item) => item.part);
}

function getVerdictCounts() {
  const counts = { ALL: 0, KEEP: 0, MAYBE: 0, TOSS: 0 };
  for (const part of state.parts) {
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
    banner.innerHTML = `${ICONS.offline} <span>Offline Mode — Inventory search, viewing, manual entry &amp; .zip backup work locally. AI Scan needs internet.</span>`;
  }
}

// ============================================================================
// Core Data & Navigation Actions
// ============================================================================

async function loadInventory({ preserveSearchFocus = false } = {}) {
  try {
    state.parts = await getAllParts();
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
  const newId = await generateUniqueSharpieId();
  const draft = createEmptyDraft(newId);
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
  state.idInputRaw = newId;
  state.idInputFeedback = '';
  state.saving = false;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'instant' });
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
  state.draft = { ...part };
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
  const nextQty = Math.max(0, (Number(part.quantity) || 0) + delta);
  if (nextQty === part.quantity) return;
  try {
    await savePart({ ...part, quantity: nextQty });
    showToast(`${part.id} quantity updated to x${nextQty}`, { type: 'success', duration: 2000 });
  } catch (err) {
    showToast(`Failed to update quantity: ${err?.message || err}`, { type: 'error' });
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
// Photo Capture, Gemini Analysis & Sharpie ID Logic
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
  const idLabel = state.draft?.id ? `${state.draft.id} — ` : '';

  if (slot === 'front' && frontSrc) {
    openPhotoLightbox({
      src: frontSrc,
      caption: `${idLabel}Front of Board`,
      altSrc: backSrc,
      altCaption: backSrc ? `${idLabel}Back of Board` : ''
    });
  } else if (slot === 'back' && backSrc) {
    openPhotoLightbox({
      src: backSrc,
      caption: `${idLabel}Back of Board`,
      altSrc: frontSrc,
      altCaption: frontSrc ? `${idLabel}Front of Board` : ''
    });
  }
}

function openPartLightbox(part, side = 'front') {
  const frontSrc = safeImageDataUrl(part?.frontImageDataUrl);
  const backSrc = safeImageDataUrl(part?.backImageDataUrl);
  const label = `${part.id} — ${part.partName || 'Board'}`;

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

    const newId = await generateUniqueSharpieId();
    state.draft = {
      ...createEmptyDraft(newId),
      ...result,
      id: newId,
      quantity: 1,
      clueUsed: state.clueInput.trim(),
      personalNotes: '',
      frontImageDataUrl: state.frontPhoto.dataUrl,
      backImageDataUrl: state.backPhoto?.dataUrl || ''
    };
    state.scanStep = 'review';
    state.editingIdMode = false;
    state.idInputRaw = newId;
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

async function handleRerollSharpieId() {
  if (!state.draft) return;
  const exclude = state.draft.id ? [state.draft.id] : [];
  const nextId = await generateUniqueSharpieId(exclude);
  state.draft.id = nextId;
  state.idInputRaw = nextId;
  state.idInputFeedback = '';
  updateSharpieBannerDom();
  showToast(`New Sharpie ID: ${nextId}`, { type: 'info', duration: 1800 });
}

function validateManualSharpieInput(rawValue) {
  const upper = String(rawValue || '').toUpperCase();
  const bannedFound = [];
  const otherInvalid = [];

  for (const ch of upper) {
    if (/\s/.test(ch)) continue;
    if (BANNED_SHARPIE_SET.has(ch)) {
      if (!bannedFound.includes(ch)) bannedFound.push(ch);
    } else if (!SHARPIE_ALPHABET.includes(ch)) {
      if (!otherInvalid.includes(ch)) otherInvalid.push(ch);
    }
  }

  const sanitized = sanitizeSharpieId(upper);
  state.idInputRaw = sanitized;

  if (bannedFound.length > 0) {
    state.idInputFeedback = `Skipped Sharpie-ambiguous character${bannedFound.length > 1 ? 's' : ''}: ${bannedFound.join(', ')} (banned: 0/O, 1/I/L, 2/Z, 5/S, 8/B).`;
  } else if (otherInvalid.length > 0) {
    state.idInputFeedback = `Only Sharpie-safe characters (${SHARPIE_ALPHABET}) are allowed.`;
  } else if (sanitized.length < 4) {
    state.idInputFeedback = `Enter ${4 - sanitized.length} more character${4 - sanitized.length === 1 ? '' : 's'} (4 required).`;
  } else {
    const duplicate = state.parts.find(
      (p) => p.id === sanitized && p.id !== state.editOriginalId
    );
    if (duplicate) {
      state.idInputFeedback = `Warning: ${sanitized} is already assigned to "${duplicate.partName || 'another part'}". Pick a different ID or saving will overwrite it.`;
    } else {
      state.idInputFeedback = `Valid Sharpie-safe ID: ${sanitized}`;
    }
  }

  if (isValidSharpieId(sanitized) && state.draft) {
    state.draft.id = sanitized;
  }
}

function updateSharpieBannerDom() {
  const badge = document.getElementById('review-sharpie-badge');
  if (badge && state.draft) {
    badge.textContent = state.draft.id;
  }
  const feedbackEl = document.getElementById('sharpie-id-feedback');
  if (feedbackEl) {
    feedbackEl.textContent = state.idInputFeedback;
    const isGood = state.idInputFeedback.startsWith('Valid');
    const isWarn = state.idInputFeedback.startsWith('Warning') || state.idInputFeedback.startsWith('Skipped');
    feedbackEl.style.color = isGood ? '#34d399' : isWarn ? '#fbbf24' : '#94a3b8';
  }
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

  const qtyVal = readVal('draft-quantity');
  if (qtyVal !== undefined) {
    const parsed = Number.parseInt(qtyVal, 10);
    state.draft.quantity = Number.isFinite(parsed) && parsed >= 0 ? parsed : 1;
  }
}

async function handleSaveDraft({ scanNext = false } = {}) {
  if (!state.draft || state.saving) return;
  syncDraftFromReviewDom();

  const candidateId = state.editingIdMode ? sanitizeSharpieId(state.idInputRaw) : state.draft.id;
  if (!isValidSharpieId(candidateId)) {
    showToast('Sharpie ID must be exactly 4 allowed characters (no 0/O, 1/I/L, 2/Z, 5/S, 8/B).', {
      type: 'error',
      duration: 4000
    });
    state.editingIdMode = true;
    renderApp();
    return;
  }

  state.draft.id = candidateId;
  if (!state.draft.partName.trim()) {
    state.draft.partName = state.draft.mainChip.trim() || `Unnamed Board (${candidateId})`;
  }

  state.saving = true;
  renderApp();

  try {
    const oldId = state.editOriginalId;
    const saved = await savePart({
      ...state.draft,
      id: candidateId,
      partName: state.draft.partName.trim(),
      mainChip: state.draft.mainChip.trim(),
      summary: state.draft.summary.trim(),
      projectIdeas: state.draft.projectIdeas.trim(),
      specsAndPinout: state.draft.specsAndPinout.trim(),
      logicVoltageWarning: state.draft.logicVoltageWarning.trim(),
      verdictReason: state.draft.verdictReason.trim(),
      clueUsed: state.draft.clueUsed.trim(),
      personalNotes: state.draft.personalNotes.trim(),
      quantity: Math.max(0, Number.parseInt(state.draft.quantity, 10) || 0)
    });

    // If editing an existing part and the user renamed its Sharpie ID, clean up the old key
    if (oldId && oldId !== saved.id) {
      await deletePart(oldId);
    }

    state.saving = false;
    showToast(`Saved ${saved.id}!`, { type: 'success' });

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
// Modal Controllers (Settings, Backup/Restore, Help, Delete Confirmation)
// ============================================================================

async function openModal(modalName, { partId = null } = {}) {
  state.modal = modalName;
  state.deleteTargetId = partId;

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
      // If user currently had a custom model typed that matches a loaded model, highlight it in the dropdown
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

  // Clear missing-key error on scan screen if key is now set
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
    // Automatically persist valid key & model so user doesn't forget to click Save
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
    showToast(`Deleted ${id}`, { type: 'info' });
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
        <button type="button" class="bb-brand" data-action="go-home" aria-label="BenchBuddy Home">
          <span class="bb-brand-icon">${ICONS.chip}</span>
          <span>
            <span class="bb-brand-title">BenchBuddy</span>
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

          <button type="button" class="bb-btn-icon" data-action="open-help" title="Workbench Setup &amp; Help" aria-label="Help and Setup Guide">
            ${ICONS.help}
          </button>

          <button type="button" class="bb-btn-icon" data-action="open-backup" title="Portable .zip Backup &amp; Restore" aria-label="Backup and Restore">
            ${ICONS.backup}
          </button>

          <button type="button" class="bb-btn-icon" data-action="open-settings" title="${apiReady ? 'Gemini Settings' : 'Setup Required: Add Gemini API Key'}" aria-label="Settings">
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
  const qty = Number.isFinite(Number(part.quantity)) ? Number(part.quantity) : 1;

  return `
    <button type="button" class="bb-part-card" data-action="open-detail" data-part-id="${escapeHtml(part.id)}">
      <div class="bb-part-card-media">
        ${frontSrc
          ? `<img src="${frontSrc}" alt="${escapeHtml(part.partName || part.id)}" class="bb-part-card-img" loading="lazy" />`
          : `<div class="bb-part-card-placeholder">${ICONS.chip}<span>No Photo</span></div>`}
        <div class="bb-part-card-overlay-top">
          <span class="sharpie-badge sharpie-badge--card">${escapeHtml(part.id)}</span>
          <span class="bb-verdict bb-verdict--${escapeHtml(part.verdict)}">${escapeHtml(part.verdict)}</span>
        </div>
      </div>

      <div class="bb-part-card-body">
        <h3 class="bb-part-card-name">${escapeHtml(part.partName || 'Unnamed Component')}</h3>
        <p class="bb-part-card-chip">${escapeHtml(part.mainChip || 'Unknown / Discrete')}</p>
        <div class="bb-part-card-footer">
          <span class="bb-category-pill">${escapeHtml(part.category || 'Passive / Misc')}</span>
          <span class="bb-qty-pill">x${qty}</span>
        </div>
      </div>
    </button>
  `;
}

function renderHomeResultsHtml() {
  if (state.loading) {
    return `<div class="bb-empty"><div class="bb-spinner bb-spinner--lg" style="margin:0 auto 0.75rem;color:#38bdf8;"></div><p style="margin:0;">Loading workbench inventory&hellip;</p></div>`;
  }

  if (state.parts.length === 0) {
    const apiReady = hasApiKey();
    return `
      <section class="bb-empty">
        <div class="bb-empty-icon">${ICONS.chip}</div>
        <h2>Your Workbench Catalog Is Empty</h2>
        <p>
          Snap a photo of any mystery circuit board to get plain-English specs, 3.3V/5V warnings, a KEEP/MAYBE/TOSS verdict, and a Sharpie-safe bag code.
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
        <p>Nothing matched your current Sharpie ID, search query, or filters.</p>
        <div class="bb-empty-actions">
          <button type="button" class="bb-btn bb-btn-primary" data-action="reset-filters">
            Clear Search &amp; Filters
          </button>
        </div>
      </section>
    `;
  }

  const activeFilters = Boolean(
    state.searchQuery.trim() || state.verdictFilter !== 'ALL' || state.categoryFilter !== 'ALL'
  );

  return `
    <div class="bb-results-meta">
      <span>Showing <strong>${filtered.length}</strong> of ${state.parts.length} saved board${state.parts.length === 1 ? '' : 's'}${state.searchQuery.trim() ? ' (Sharpie ID matches ranked first)' : ''}</span>
      ${activeFilters ? `<button type="button" class="bb-btn bb-btn-ghost bb-btn-sm" style="min-height:36px;padding:0.2rem 0.6rem;" data-action="reset-filters">Clear filters</button>` : ''}
    </div>
    <div class="bb-grid">
      ${filtered.map(renderPartCardHtml).join('')}
    </div>
  `;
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

function renderHomeViewHtml() {
  return `
    <main class="bb-main">
      <div class="bb-container">
        <section class="bb-toolbar" aria-label="Search and filter inventory">
          <div class="bb-search-wrap">
            <span class="bb-search-icon">${ICONS.search}</span>
            <input
              id="home-search-input"
              type="search"
              class="bb-search-input"
              value="${escapeHtml(state.searchQuery)}"
              placeholder="Search Sharpie ID (e.g. K7), chip, 3.3V, I2C, notes..."
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false"
              enterkeyhint="search"
              aria-label="Search inventory by Sharpie ID, part name, chip, specs, or notes"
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

          <div class="bb-filter-row">
            <div class="bb-chip-scroll" id="home-verdict-chips" role="group" aria-label="Filter by verdict">
              ${renderVerdictChipsHtml()}
            </div>

            <select
              id="home-category-select"
              class="bb-select bb-category-select"
              aria-label="Filter by category"
            >
              <option value="ALL" ${state.categoryFilter === 'ALL' ? 'selected' : ''}>All Categories</option>
              ${CATEGORIES.map(
                (cat) =>
                  `<option value="${escapeHtml(cat)}" ${state.categoryFilter === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`
              ).join('')}
            </select>
          </div>
        </section>

        <div id="home-results">
          ${renderHomeResultsHtml()}
        </div>
      </div>
    </main>

    <div class="bb-fab-bar" aria-label="Add component actions">
      <button type="button" class="bb-btn bb-fab-secondary" data-action="open-manual" title="Enter a part manually (works 100% offline)">
        ${ICONS.edit}
        <span>Manual Entry</span>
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
  const chipsEl = document.getElementById('home-verdict-chips');
  if (chipsEl) {
    chipsEl.innerHTML = renderVerdictChipsHtml();
  }
  const resultsEl = document.getElementById('home-results');
  if (resultsEl) {
    resultsEl.innerHTML = renderHomeResultsHtml();
  }
}

// ============================================================================
// Rendering: Screen 2 — Scan & AI Triage (Step A: Capture, Step B: Review)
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

  return `
    <main class="bb-main">
      <div class="bb-container bb-view-narrow">
        <div class="bb-subnav">
          <button type="button" class="bb-btn bb-btn-ghost" data-action="go-home">
            ${ICONS.back}
            <span>Inventory</span>
          </button>
          <h1 class="bb-subnav-title">Scan &amp; Triage Board</h1>
          <span class="bb-category-pill font-mono">${escapeHtml(selectedModel)}</span>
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
              placeholder="e.g., Sticker says GY-BME280 or 3.3V I2C..."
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
          <h1 class="bb-subnav-title">${isEditingExisting ? `Edit ${escapeHtml(state.editOriginalId)}` : 'Review, Label &amp; Save'}</h1>
          <span class="bb-verdict bb-verdict--${escapeHtml(d.verdict)}">${escapeHtml(d.verdict)}</span>
        </div>

        <!-- Giant Sharpie ID Banner -->
        <section class="bb-sharpie-banner" aria-label="Sharpie bag label code">
          <p class="bb-sharpie-prompt">
            ${isEditingExisting ? 'Bag Sharpie Code:' : 'Write this code on the bag with a Sharpie:'}
          </p>
          <div class="bb-sharpie-hero-row">
            <div id="review-sharpie-badge" class="sharpie-badge sharpie-badge--hero">${escapeHtml(d.id)}</div>
            <div class="bb-sharpie-controls">
              <button type="button" class="bb-btn bb-btn-sm" data-action="reroll-id">
                ${ICONS.refresh}
                <span>Re-roll ID</span>
              </button>
              <button type="button" class="bb-btn bb-btn-sm ${state.editingIdMode ? 'bb-btn-primary' : ''}" data-action="toggle-edit-id">
                ${ICONS.edit}
                <span>${state.editingIdMode ? 'Done Editing ID' : 'Edit ID'}</span>
              </button>
            </div>
          </div>

          ${state.editingIdMode ? `
            <div class="bb-sharpie-editor">
              <label class="bb-label" for="sharpie-manual-input" style="margin-bottom:0.4rem;">
                <span>Manual 4-Character Sharpie ID</span>
                <span style="font-size:0.75rem;color:#94a3b8;">No 0/O, 1/I/L, 2/Z, 5/S, 8/B</span>
              </label>
              <input
                id="sharpie-manual-input"
                type="text"
                class="bb-input bb-sharpie-input"
                maxlength="4"
                value="${escapeHtml(state.idInputRaw)}"
                placeholder="K7M4"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
              />
              <div id="sharpie-id-feedback" style="margin-top:0.45rem;font-size:0.84rem;font-weight:600;color:${state.idInputFeedback.startsWith('Valid') ? '#34d399' : '#fbbf24'};">
                ${escapeHtml(state.idInputFeedback || `Allowed: ${SHARPIE_ALPHABET}`)}
              </div>
            </div>
          ` : ''}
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

        <!-- Editable Component Specifications -->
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

            <div class="bb-field">
              <label class="bb-label" for="draft-quantity">Quantity in Bag / Bin</label>
              <div class="bb-stepper" style="width:fit-content;">
                <button type="button" class="bb-stepper-btn" data-action="draft-qty-step" data-delta="-1" aria-label="Decrease quantity">&minus;</button>
                <input
                  id="draft-quantity"
                  type="number"
                  min="0"
                  max="9999"
                  inputmode="numeric"
                  class="bb-stepper-val"
                  value="${Number.isFinite(Number(d.quantity)) ? Number(d.quantity) : 1}"
                />
                <button type="button" class="bb-stepper-btn" data-action="draft-qty-step" data-delta="1" aria-label="Increase quantity">+</button>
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
                placeholder="Supply voltage, I2C/SPI/UART bus, key header pins..."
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
  const qty = Number.isFinite(Number(part.quantity)) ? Number(part.quantity) : 1;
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

        <!-- Detail Hero Card -->
        <section class="bb-detail-hero">
          <div class="bb-detail-hero-top">
            <span class="sharpie-badge sharpie-badge--hero">${escapeHtml(part.id)}</span>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:0.5rem;">
              <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;justify-content:flex-end;">
                <span class="bb-verdict bb-verdict--${escapeHtml(part.verdict)}">${escapeHtml(part.verdict)}</span>
                <span class="bb-category-pill">${escapeHtml(part.category || 'Passive / Misc')}</span>
              </div>
              <div class="bb-stepper" aria-label="Adjust quantity">
                <button type="button" class="bb-stepper-btn" data-action="detail-qty-step" data-part-id="${escapeHtml(part.id)}" data-delta="-1" aria-label="Decrease quantity">&minus;</button>
                <span class="bb-stepper-val" style="display:inline-flex;align-items:center;justify-content:center;">x${qty}</span>
                <button type="button" class="bb-stepper-btn" data-action="detail-qty-step" data-part-id="${escapeHtml(part.id)}" data-delta="1" aria-label="Increase quantity">+</button>
              </div>
            </div>
          </div>

          <div>
            <h1 class="bb-detail-title">${escapeHtml(part.partName || 'Unnamed Component')}</h1>
            <p class="bb-detail-chip">${escapeHtml(part.mainChip || 'Unknown / Discrete')}</p>
            ${part.verdictReason ? `
              <p style="margin:0.65rem 0 0;font-size:0.94rem;color:#e2e8f0;padding:0.6rem 0.8rem;border-radius:0.6rem;background:rgba(15,23,42,0.55);border:1px solid var(--bb-border);">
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
                  <img src="${frontSrc}" alt="Front of ${escapeHtml(part.partName || part.id)}" />
                  <span class="bb-photo-meta-badge">Front</span>
                  <span class="bb-photo-zoom-hint">Tap to Zoom</span>
                </div>
              ` : ''}
              ${backSrc ? `
                <div class="bb-photo-preview-box" data-action="zoom-part-photo" data-part-id="${escapeHtml(part.id)}" data-side="back" role="button" tabindex="0" aria-label="Zoom Back photo">
                  <img src="${backSrc}" alt="Back of ${escapeHtml(part.partName || part.id)}" />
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

        <!-- Specs, Summary, Ideas, Notes -->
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
// Rendering: Modals (Settings, Backup/Restore, Help, Delete Confirmation)
// ============================================================================

function renderStorageSummaryHtml() {
  const stats = state.storageStats;
  const partCount = stats ? stats.partCount : state.parts.length;
  const approxSize = stats ? formatBytes(stats.estimatedBytes) : 'Calculating...';
  const quotaNote =
    stats && stats.quotaBytes
      ? `Browser storage: ${formatBytes(stats.usageBytes)} / ${formatBytes(stats.quotaBytes)}`
      : 'Stored locally in IndexedDB on this device';

  return `
    <div class="bb-stats-row">
      <div class="bb-stat-box">
        <div class="bb-stat-label">Saved Boards</div>
        <div class="bb-stat-val">${partCount}</div>
      </div>
      <div class="bb-stat-box">
        <div class="bb-stat-label">Catalog Size</div>
        <div class="bb-stat-val">${escapeHtml(approxSize)}</div>
      </div>
    </div>
    <div style="font-size:0.78rem;color:#94a3b8;margin-top:-0.4rem;">${escapeHtml(quotaNote)}</div>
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
          <h2 class="bb-modal-title" id="modal-settings-title">${ICONS.settings}<span>Gemini Vision Settings</span></h2>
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
          <h2 class="bb-modal-title" id="modal-backup-title">${ICONS.backup}<span>Portable .zip Backup &amp; Restore</span></h2>
          <button type="button" class="bb-btn-icon" data-action="close-modal" aria-label="Close backup dialog">${ICONS.x}</button>
        </div>

        <div class="bb-modal-body">
          ${renderStorageSummaryHtml()}

          <!-- Export Section -->
          <div class="bb-help-card">
            <h3>${ICONS.download}<span>Export Backup (.zip)</span></h3>
            <p style="margin:0 0 0.75rem;">
              Bundles <code>inventory.json</code> plus all crisp Front/Back board photos in an <code>/images/</code> folder so you can archive on your home network drive or open on your Windows laptop.
            </p>
            <button type="button" class="bb-btn bb-btn-primary" style="width:100%;" data-action="backup-export" ${state.backupExporting ? 'disabled' : ''}>
              ${state.backupExporting
                ? '<span class="bb-spinner" style="color:#082f49;"></span><span>Building .zip backup&hellip;</span>'
                : `${ICONS.download}<span>Export Backup (.zip)</span>`}
            </button>
            ${state.backupExportResult ? `
              <div class="bb-alert bb-alert--success" style="margin-top:0.75rem;font-size:0.86rem;">
                <div><strong>Downloaded:</strong> <span class="font-mono">${escapeHtml(state.backupExportResult.filename)}</span></div>
                <div>${state.backupExportResult.partCount} parts &bull; ${state.backupExportResult.imageCount} photos &bull; ${escapeHtml(formatBytes(state.backupExportResult.byteSize))}</div>
              </div>
            ` : ''}
          </div>

          <!-- Import Section -->
          <div class="bb-help-card">
            <h3>${ICONS.upload}<span>Import Backup (.zip)</span></h3>
            <p style="margin:0 0 0.75rem;">
              Choose any previously exported <code>BenchBuddy_Backup_*.zip</code> file to inspect its contents before merging or replacing your local catalog.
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
  const allowedTiles = SHARPIE_ALPHABET.split('')
    .map((ch) => `<span class="bb-char-tile">${escapeHtml(ch)}</span>`)
    .join('');

  const bannedTiles = BANNED_SHARPIE_CHARS
    .map((ch) => `<span class="bb-char-tile bb-char-tile--banned">${escapeHtml(ch)}</span>`)
    .join('');

  return `
    <div class="bb-modal-backdrop" data-action="backdrop-close">
      <div class="bb-modal" role="dialog" aria-modal="true" aria-labelledby="modal-help-title">
        <div class="bb-modal-header">
          <h2 class="bb-modal-title" id="modal-help-title">${ICONS.help}<span>BenchBuddy Quick-Start Guide</span></h2>
          <button type="button" class="bb-btn-icon" data-action="close-modal" aria-label="Close help">${ICONS.x}</button>
        </div>

        <div class="bb-modal-body">
          <div class="bb-help-card">
            <h3>1. Free Google Gemini API Key</h3>
            <ol>
              <li>Open <a class="bb-link" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a> and sign in with Google.</li>
              <li>Click <strong>Create API key</strong> and copy it.</li>
              <li>Tap the <strong>Gear (Settings)</strong> icon, paste your key, keep <strong>Gemini 3.5 Flash-Lite</strong> (or tap <strong>Load Models for My Key</strong> to see all active models on your account), and tap <strong>Test Connection</strong>. Your key never leaves this device except to call Gemini.</li>
            </ol>
            <div style="margin-top:0.65rem;">
              <button type="button" class="bb-btn bb-btn-amber bb-btn-sm" data-action="open-settings">
                ${ICONS.settings}
                <span>Open Settings Now</span>
              </button>
            </div>
          </div>

          <div class="bb-help-card">
            <h3>2. Install on Google Pixel 9 Pro</h3>
            <ol>
              <li>Open your BenchBuddy GitHub Pages URL in <strong>Google Chrome</strong>.</li>
              <li>Tap the <strong>three-dot menu (&vellip;)</strong> in the top-right corner.</li>
              <li>Tap <strong>Add to Home screen</strong> &rarr; choose <strong>Install</strong> (not Create shortcut) so it runs full-screen with offline caching.</li>
            </ol>
          </div>

          <div class="bb-help-card">
            <h3>3. Pixel 9 Pro Macro Focus Tips</h3>
            <ul>
              <li>Hold the Pixel 9 Pro <strong>2–3 inches</strong> above the board under bright workbench light.</li>
              <li>Wait a beat for the yellow <strong>Macro Focus flower icon</strong> to lock onto tiny black IC laser markings.</li>
              <li>Tilt the board slightly (10–15&deg;) to cut glare off shiny black epoxy chips.</li>
              <li>Shoot the <strong>Back</strong> too whenever pin labels or model text are printed on the underside, and dictate any bag sticker text into the <strong>Clue</strong> box.</li>
            </ul>
          </div>

          <div class="bb-help-card">
            <h3>4. Sharpie-Bleed-Safe 4-Character IDs</h3>
            <p style="margin:0;">
              Thick Sharpie ink bleeds on slick anti-static bags, so BenchBuddy uses only <strong>${SHARPIE_ALPHABET.length} unambiguous characters</strong> (${(SHARPIE_ALPHABET.length ** 4).toLocaleString('en-US')} unique codes):
            </p>
            <div style="font-size:0.78rem;font-weight:700;color:#34d399;margin-top:0.6rem;">ALLOWED (${SHARPIE_ALPHABET.length}):</div>
            <div class="bb-alphabet-grid">${allowedTiles}</div>
            <div style="font-size:0.78rem;font-weight:700;color:#fca5a5;margin-top:0.7rem;">EXCLUDED TO PREVENT MISREADS (${BANNED_SHARPIE_CHARS.length}):</div>
            <div class="bb-alphabet-grid">${bannedTiles}</div>
          </div>

          <div class="bb-help-card">
            <h3>5. Backup &amp; Windows Laptop Viewing</h3>
            <ol>
              <li>Tap the <strong>Backup / Restore</strong> icon on your Pixel 9 Pro and tap <strong>Export Backup (.zip)</strong>.</li>
              <li>Copy <code>BenchBuddy_Backup_YYYY-MM-DD_Nparts.zip</code> to your Windows laptop or home mesh network drive (USB, Quick Share, or Drive).</li>
              <li>Open the exact same GitHub Pages URL in Chrome/Edge on Windows &rarr; tap <strong>Backup / Restore</strong> &rarr; <strong>Import Backup (.zip)</strong> &rarr; choose <strong>Replace Entire Inventory</strong> for a clean big-screen mirror, or <strong>Merge / Update</strong> to combine changes.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderConfirmDeleteModalHtml() {
  const part = state.parts.find((p) => p.id === state.deleteTargetId);
  const label = part ? `${part.id} — ${part.partName}` : state.deleteTargetId || 'this part';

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

  if (state.modal === 'settings') {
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
// Event Delegation (App Root & Modal Root)
// ============================================================================

function attachEventListeners() {
  const appRoot = document.getElementById('app-root');
  const modalRoot = document.getElementById('modal-root');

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
        openManualEntry({ keepCapturedPhotos: false });
        break;
      case 'skip-ai-manual':
        openManualEntry({ keepCapturedPhotos: true });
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
        state.verdictFilter = 'ALL';
        state.categoryFilter = 'ALL';
        const input = document.getElementById('home-search-input');
        if (input) input.value = '';
        const catSelect = document.getElementById('home-category-select');
        if (catSelect) catSelect.value = 'ALL';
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
      case 'reroll-id':
        syncDraftFromReviewDom();
        await handleRerollSharpieId();
        break;
      case 'toggle-edit-id':
        syncDraftFromReviewDom();
        state.editingIdMode = !state.editingIdMode;
        if (state.editingIdMode && state.draft) {
          state.idInputRaw = state.draft.id;
          state.idInputFeedback = `Allowed: ${SHARPIE_ALPHABET}`;
        }
        renderApp();
        if (state.editingIdMode) {
          const inp = document.getElementById('sharpie-manual-input');
          inp?.focus();
          inp?.select();
        }
        break;
      case 'set-draft-verdict':
        if (state.draft) {
          syncDraftFromReviewDom();
          state.draft.verdict = target.dataset.verdict || 'MAYBE';
          renderApp();
        }
        break;
      case 'draft-qty-step': {
        if (!state.draft) break;
        const delta = Number.parseInt(target.dataset.delta || '0', 10);
        const qtyInput = document.getElementById('draft-quantity');
        const current = qtyInput ? Number.parseInt(qtyInput.value, 10) || 0 : Number(state.draft.quantity) || 0;
        const next = Math.max(0, current + delta);
        state.draft.quantity = next;
        if (qtyInput) qtyInput.value = String(next);
        break;
      }
      case 'discard-scan-next':
        showToast('Discarded board — ready for the next bag!', { type: 'info', duration: 2200 });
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
      case 'zoom-part-photo': {
        const part = state.parts.find((p) => p.id === target.dataset.partId);
        if (part) openPartLightbox(part, target.dataset.side || 'front');
        break;
      }
      default:
        break;
    }
  });

  // Keyboard support for clickable photo previews (Enter/Space)
  appRoot?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target.closest('[data-action="zoom-slot"], [data-action="zoom-part-photo"]');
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

    if (el.id === 'sharpie-manual-input') {
      validateManualSharpieInput(el.value);
      if (el.value !== state.idInputRaw) {
        el.value = state.idInputRaw;
      }
      updateSharpieBannerDom();
    }
  });

  appRoot?.addEventListener('change', (event) => {
    const el = event.target;
    if (!el) return;

    if (el.id === 'home-category-select') {
      state.categoryFilter = el.value || 'ALL';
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
      case 'install-app':
        handleInstallApp();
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
    if (el.id === 'settings-model-preset') {
      const keyInput = document.getElementById('settings-api-key');
      if (keyInput) state.settingsKeyDraft = keyInput.value;
      state.settingsPreset = el.value;
      renderModal();
    } else if (el.id === 'backup-import-input' && el.files && el.files[0]) {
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
    showToast('A newer version of BenchBuddy is ready.', {
      type: 'info',
      duration: 0,
      actionLabel: 'Reload',
      onAction: () => {
        const waiting = state.swRegistration?.waiting;
        if (waiting) {
          let reloaded = false;
          navigator.serviceWorker?.addEventListener('controllerchange', () => {
            if (!reloaded) {
              reloaded = true;
              window.location.reload();
            }
          });
          waiting.postMessage({ type: 'SKIP_WAITING' });
          window.setTimeout(() => {
            if (!reloaded) window.location.reload();
          }, 1200);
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
