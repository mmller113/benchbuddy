// camera.js — BenchBuddy Image Compression Pipeline & Full-Screen Photo Inspector Lightbox
// Pure client-side ES module; zero external dependencies.

export const MAX_IMAGE_EDGE = 1600;
export const JPEG_QUALITY = 0.82;

const LIGHTBOX_ID = 'benchbuddy-photo-lightbox';
const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

let activeLightboxCleanup = null;

/**
 * Converts a data URL (e.g. "data:image/jpeg;base64,/9j/4AAQ...") into its MIME type and raw base64 data.
 * @param {string} dataUrl
 * @returns {{ mimeType: string, data: string }}
 */
export function dataUrlToBase64(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
    throw new Error('Invalid image data URL: value is empty.');
  }
  const trimmed = dataUrl.trim();
  const match = /^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,(.*)$/is.exec(trimmed);
  if (!match) {
    throw new Error('Invalid image data URL: expected a base64-encoded data URL.');
  }
  const mimeType = (match[1] || 'image/jpeg').trim().toLowerCase();
  const data = match[2].replace(/\s+/g, '');
  if (!data) {
    throw new Error('Invalid image data URL: base64 payload is empty.');
  }
  return { mimeType, data };
}

/**
 * Formats a byte count into a concise human-readable string (e.g. "0 B", "214 KB", "1.4 MB").
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) {
    return '0 B';
  }
  if (num < 1024) {
    return `${Math.round(num)} B`;
  }
  const kb = num / 1024;
  if (kb < 1024) {
    return kb < 10 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(1)} MB`;
  }
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

/**
 * Estimates decoded byte length from a base64 string.
 * @param {string} base64Data
 * @returns {number}
 */
function estimateBase64ByteSize(base64Data) {
  if (!base64Data) return 0;
  const padding = base64Data.endsWith('==') ? 2 : base64Data.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64Data.length * 3) / 4) - padding);
}

/**
 * Loads an image Blob/File via HTMLImageElement using ObjectURL with FileReader fallback.
 * @param {Blob} file
 * @returns {Promise<{ source: HTMLImageElement, width: number, height: number, cleanup: () => void }>}
 */
function loadViaHtmlImage(file) {
  return new Promise((resolve, reject) => {
    const loadFromSrc = (src, revokeOnDone) => {
      const img = new Image();
      const finishCleanup = () => {
        if (revokeOnDone) {
          try {
            URL.revokeObjectURL(src);
          } catch {
            // ignore revoke errors
          }
        }
      };

      img.onload = () => {
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        if (!width || !height) {
          finishCleanup();
          reject(new Error('Could not read image dimensions. The file may be unreadable or unsupported.'));
          return;
        }
        resolve({ source: img, width, height, cleanup: finishCleanup });
      };

      img.onerror = () => {
        finishCleanup();
        reject(new Error('Unable to decode this image file. Try a standard JPEG, PNG, or WebP photo.'));
      };

      img.src = src;
    };

    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      try {
        const objectUrl = URL.createObjectURL(file);
        loadFromSrc(objectUrl, true);
        return;
      } catch {
        // Fall through to FileReader
      }
    }

    if (typeof FileReader !== 'undefined') {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          loadFromSrc(reader.result, false);
        } else {
          reject(new Error('Failed to read the selected image file.'));
        }
      };
      reader.onerror = () => {
        reject(new Error('Failed to read the selected image file.'));
      };
      reader.readAsDataURL(file);
      return;
    }

    reject(new Error('This browser cannot decode image files locally.'));
  });
}

/**
 * Decodes an image File/Blob using createImageBitmap when available, falling back to Image.
 * @param {Blob} file
 * @returns {Promise<{ source: ImageBitmap | HTMLImageElement, width: number, height: number, cleanup: () => void }>}
 */
async function decodeImageSource(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap && bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => {
            try {
              bitmap.close();
            } catch {
              // ignore close errors
            }
          }
        };
      }
      if (bitmap && typeof bitmap.close === 'function') {
        bitmap.close();
      }
    } catch {
      // Fall back to HTMLImageElement decoding
    }
  }

  return loadViaHtmlImage(file);
}

/**
 * Validates, resizes (keeping aspect ratio, never upscaling), and JPEG-compresses an image File/Blob.
 * @param {File|Blob} file
 * @param {{ maxEdge?: number, quality?: number }} [options]
 * @returns {Promise<{ dataUrl: string, width: number, height: number, byteSize: number, originalSize: number }>}
 */
export async function compressImageFile(file, { maxEdge = MAX_IMAGE_EDGE, quality = JPEG_QUALITY } = {}) {
  const isBlobLike =
    file &&
    typeof file === 'object' &&
    ((typeof Blob !== 'undefined' && file instanceof Blob) ||
      (typeof file.size === 'number' && typeof file.slice === 'function'));

  if (!isBlobLike) {
    throw new Error('Please choose a valid photo file to scan.');
  }

  if (file.type && !String(file.type).toLowerCase().startsWith('image/')) {
    throw new Error(`Unsupported file type (${file.type}). Please select a photo (JPEG, PNG, WebP, or HEIC).`);
  }

  if (typeof document === 'undefined') {
    throw new Error('Image compression requires a browser canvas environment.');
  }

  const targetMaxEdge = Number.isFinite(Number(maxEdge)) && Number(maxEdge) > 0 ? Math.round(Number(maxEdge)) : MAX_IMAGE_EDGE;
  const targetQuality = Math.min(1, Math.max(0.1, Number.isFinite(Number(quality)) ? Number(quality) : JPEG_QUALITY));

  const decoded = await decodeImageSource(file);

  const canvas = document.createElement('canvas');
  try {
    const longestSide = Math.max(decoded.width, decoded.height);
    const scale = longestSide > targetMaxEdge ? targetMaxEdge / longestSide : 1;
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas for photo compression.');
    }

    // Neutral dark workbench fill in case source image has alpha transparency (e.g. PNG)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }

    ctx.drawImage(decoded.source, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', targetQuality);
    const { data } = dataUrlToBase64(dataUrl);
    const byteSize = estimateBase64ByteSize(data);

    return {
      dataUrl,
      width,
      height,
      byteSize,
      originalSize: Number(file.size) || 0
    };
  } finally {
    decoded.cleanup();
    // Release backing bitmap memory immediately on mobile browsers
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Derives a short pill label for Front/Back switching in the lightbox.
 * @param {string} caption
 * @param {string} fallback
 * @returns {string}
 */
function inferSideLabel(caption, fallback) {
  const text = String(caption || '').trim();
  if (/\bfront\b/i.test(text)) return 'Front';
  if (/\bback\b/i.test(text)) return 'Back';
  return fallback;
}

/**
 * Closes and removes the active full-screen photo inspector lightbox if open.
 */
export function closePhotoLightbox() {
  if (typeof activeLightboxCleanup === 'function') {
    const cleanup = activeLightboxCleanup;
    activeLightboxCleanup = null;
    cleanup();
    return;
  }
  if (typeof document !== 'undefined') {
    const existing = document.getElementById(LIGHTBOX_ID);
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
  }
}

/**
 * Opens a mobile-friendly, high-contrast full-screen zoomable photo inspector overlay.
 * Supports pinch-to-zoom, drag-to-pan, mouse wheel zoom, double-tap/double-click zoom,
 * Front/Back toggle pills, Escape key, and backdrop click to close.
 *
 * @param {{ src: string, caption?: string, altSrc?: string, altCaption?: string }} options
 */
export function openPhotoLightbox({ src, caption = '', altSrc = '', altCaption = '' } = {}) {
  if (typeof document === 'undefined' || !src) {
    return;
  }

  closePhotoLightbox();

  const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const prevBodyOverflow = document.body.style.overflow;
  const prevHtmlOverflow = document.documentElement.style.overflow;
  document.body.style.overflow = 'hidden';
  document.documentElement.style.overflow = 'hidden';

  const slides = [{ src, caption: String(caption || ''), label: inferSideLabel(caption, 'Front') }];
  if (altSrc) {
    const secondFallback = slides[0].label === 'Back' ? 'Front' : 'Back';
    slides.push({
      src: altSrc,
      caption: String(altCaption || ''),
      label: inferSideLabel(altCaption, secondFallback)
    });
  }

  let activeSlideIndex = 0;
  let scale = 1;
  let tx = 0;
  let ty = 0;

  // Pointer tracking for single-finger drag-to-pan and two-finger pinch-to-zoom
  const activePointers = new Map();
  let dragStartX = 0;
  let dragStartY = 0;
  let dragOriginTx = 0;
  let dragOriginTy = 0;
  let isDragging = false;
  let movedDuringPointer = false;

  let pinchStartDist = 0;
  let pinchStartScale = 1;
  let pinchStartMidX = 0;
  let pinchStartMidY = 0;
  let pinchStartTx = 0;
  let pinchStartTy = 0;
  let wasPinching = false;

  // Double-tap detection for touch devices
  let lastTapTime = 0;
  let lastTapX = 0;
  let lastTapY = 0;

  // Build overlay root
  const overlay = document.createElement('div');
  overlay.id = LIGHTBOX_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Full-screen photo inspector');
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:9999',
    'display:flex',
    'flex-direction:column',
    'background:rgba(2, 6, 23, 0.96)',
    'backdrop-filter:blur(6px)',
    '-webkit-backdrop-filter:blur(6px)',
    'color:#f8fafc',
    'font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
    'touch-action:none',
    'user-select:none',
    '-webkit-user-select:none',
    'padding-top:env(safe-area-inset-top, 0px)',
    'padding-bottom:env(safe-area-inset-bottom, 0px)'
  ].join(';');

  // Header bar
  const header = document.createElement('div');
  header.style.cssText = [
    'display:flex',
    'align-items:center',
    'justify-content:space-between',
    'gap:10px',
    'padding:10px 14px',
    'background:rgba(15, 23, 42, 0.92)',
    'border-bottom:1px solid rgba(51, 65, 85, 0.85)',
    'flex-shrink:0',
    'z-index:2'
  ].join(';');

  const captionEl = document.createElement('div');
  captionEl.style.cssText = [
    'flex:1',
    'min-width:0',
    'font-size:14px',
    'font-weight:600',
    'color:#f8fafc',
    'white-space:nowrap',
    'overflow:hidden',
    'text-overflow:ellipsis'
  ].join(';');

  const headerRight = document.createElement('div');
  headerRight.style.cssText = 'display:flex;align-items:center;gap:8px;flex-shrink:0;';

  const pillButtons = [];
  if (slides.length > 1) {
    const pillGroup = document.createElement('div');
    pillGroup.setAttribute('role', 'tablist');
    pillGroup.setAttribute('aria-label', 'Switch board side');
    pillGroup.style.cssText = [
      'display:inline-flex',
      'align-items:center',
      'background:#0f172a',
      'border:1px solid #334155',
      'border-radius:9999px',
      'padding:3px',
      'gap:2px'
    ].join(';');

    slides.forEach((slide, idx) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.textContent = slide.label;
      pill.setAttribute('role', 'tab');
      pill.style.cssText = [
        'min-height:38px',
        'padding:0 14px',
        'border-radius:9999px',
        'border:none',
        'font-size:13px',
        'font-weight:700',
        'cursor:pointer',
        'transition:background 120ms ease, color 120ms ease'
      ].join(';');
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        selectSlide(idx);
      });
      pillButtons.push(pill);
      pillGroup.appendChild(pill);
    });

    headerRight.appendChild(pillGroup);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Close photo inspector');
  closeBtn.title = 'Close (Esc)';
  closeBtn.style.cssText = [
    'width:48px',
    'height:48px',
    'border-radius:12px',
    'border:1px solid #475569',
    'background:#1e293b',
    'color:#f8fafc',
    'font-size:20px',
    'font-weight:700',
    'line-height:1',
    'display:inline-flex',
    'align-items:center',
    'justify-content:center',
    'cursor:pointer',
    'flex-shrink:0'
  ].join(';');
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closePhotoLightbox();
  });

  headerRight.appendChild(closeBtn);
  header.appendChild(captionEl);
  header.appendChild(headerRight);

  // Viewport stage
  const stage = document.createElement('div');
  stage.style.cssText = [
    'position:relative',
    'flex:1',
    'min-height:0',
    'width:100%',
    'overflow:hidden',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'touch-action:none',
    'cursor:zoom-in'
  ].join(';');

  const img = document.createElement('img');
  img.alt = caption || 'Circuit board inspection photo';
  img.draggable = false;
  img.style.cssText = [
    'max-width:96%',
    'max-height:96%',
    'object-fit:contain',
    'transform-origin:center center',
    'will-change:transform',
    'border-radius:6px',
    'box-shadow:0 20px 50px rgba(0, 0, 0, 0.65)',
    'pointer-events:auto',
    'touch-action:none'
  ].join(';');

  stage.appendChild(img);

  // Bottom controls bar
  const footer = document.createElement('div');
  footer.style.cssText = [
    'display:flex',
    'flex-direction:column',
    'align-items:center',
    'gap:6px',
    'padding:10px 14px 12px',
    'background:rgba(15, 23, 42, 0.92)',
    'border-top:1px solid rgba(51, 65, 85, 0.85)',
    'flex-shrink:0',
    'z-index:2'
  ].join(';');

  const controlsRow = document.createElement('div');
  controlsRow.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:10px;';

  const makeZoomBtn = (label, ariaLabel, minWidth = '52px') => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.setAttribute('aria-label', ariaLabel);
    btn.style.cssText = [
      'min-height:48px',
      `min-width:${minWidth}`,
      'padding:0 16px',
      'border-radius:12px',
      'border:1px solid #475569',
      'background:#1e293b',
      'color:#f8fafc',
      'font-size:15px',
      'font-weight:700',
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
      'cursor:pointer',
      'display:inline-flex',
      'align-items:center',
      'justify-content:center'
    ].join(';');
    return btn;
  };

  const zoomOutBtn = makeZoomBtn('−', 'Zoom out');
  const zoomResetBtn = makeZoomBtn('100% / Fit', 'Reset zoom to fit', '128px');
  const zoomInBtn = makeZoomBtn('+', 'Zoom in');

  controlsRow.appendChild(zoomOutBtn);
  controlsRow.appendChild(zoomResetBtn);
  controlsRow.appendChild(zoomInBtn);

  const hintEl = document.createElement('div');
  hintEl.textContent = 'Pinch or scroll to zoom · Drag to pan · Double-tap to zoom';
  hintEl.style.cssText = 'font-size:12px;color:#94a3b8;text-align:center;';

  footer.appendChild(controlsRow);
  footer.appendChild(hintEl);

  overlay.appendChild(header);
  overlay.appendChild(stage);
  overlay.appendChild(footer);

  function clampScale(nextScale) {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextScale));
  }

  function clampPan() {
    if (scale <= 1.001) {
      tx = 0;
      ty = 0;
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    const baseW = img.offsetWidth || stageRect.width;
    const baseH = img.offsetHeight || stageRect.height;
    const maxOffsetX = Math.max(0, (baseW * scale - stageRect.width) / 2) + 48;
    const maxOffsetY = Math.max(0, (baseH * scale - stageRect.height) / 2) + 48;
    tx = Math.min(maxOffsetX, Math.max(-maxOffsetX, tx));
    ty = Math.min(maxOffsetY, Math.max(-maxOffsetY, ty));
  }

  function updateTransform(animate = false) {
    clampPan();
    img.style.transition = animate ? 'transform 140ms ease-out' : 'none';
    img.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;

    const pct = Math.round(scale * 100);
    zoomResetBtn.textContent = scale <= 1.01 ? '100% / Fit' : `${pct}% · Fit`;
    zoomOutBtn.disabled = scale <= MIN_ZOOM + 0.01;
    zoomInBtn.disabled = scale >= MAX_ZOOM - 0.01;
    zoomOutBtn.style.opacity = zoomOutBtn.disabled ? '0.45' : '1';
    zoomInBtn.style.opacity = zoomInBtn.disabled ? '0.45' : '1';

    if (scale > 1.01) {
      stage.style.cursor = isDragging ? 'grabbing' : 'grab';
    } else {
      stage.style.cursor = 'zoom-in';
    }
  }

  function setZoomAtPoint(nextScale, clientX, clientY, animate = false) {
    const prevScale = scale;
    const clamped = clampScale(nextScale);
    if (clamped <= 1.001) {
      scale = 1;
      tx = 0;
      ty = 0;
      updateTransform(animate);
      return;
    }

    if (typeof clientX === 'number' && typeof clientY === 'number') {
      const rect = stage.getBoundingClientRect();
      const cx = clientX - (rect.left + rect.width / 2);
      const cy = clientY - (rect.top + rect.height / 2);
      const ratio = clamped / prevScale;
      tx = cx - (cx - tx) * ratio;
      ty = cy - (cy - ty) * ratio;
    }

    scale = clamped;
    updateTransform(animate);
  }

  function toggleZoomAt(clientX, clientY) {
    if (scale > 1.25) {
      setZoomAtPoint(1, undefined, undefined, true);
    } else {
      setZoomAtPoint(2.5, clientX, clientY, true);
    }
  }

  function selectSlide(idx) {
    activeSlideIndex = idx;
    const slide = slides[idx];
    img.src = slide.src;
    img.alt = slide.caption || `${slide.label} photo`;
    captionEl.textContent = slide.caption || `${slide.label} Photo`;
    scale = 1;
    tx = 0;
    ty = 0;
    updateTransform(false);

    pillButtons.forEach((btn, i) => {
      const isActive = i === idx;
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      btn.style.background = isActive ? '#38bdf8' : 'transparent';
      btn.style.color = isActive ? '#0f172a' : '#cbd5e1';
    });
  }

  zoomOutBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setZoomAtPoint(scale - 0.5, undefined, undefined, true);
  });

  zoomInBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setZoomAtPoint(scale + 0.5, undefined, undefined, true);
  });

  zoomResetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setZoomAtPoint(1, undefined, undefined, true);
  });

  // Mouse wheel zoom
  const onWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoomAtPoint(scale * factor, e.clientX, e.clientY, false);
  };
  stage.addEventListener('wheel', onWheel, { passive: false });

  // Double-click zoom toggle (desktop)
  const onDblClick = (e) => {
    e.preventDefault();
    toggleZoomAt(e.clientX, e.clientY);
  };
  img.addEventListener('dblclick', onDblClick);

  // Unified pointer events for mouse drag, touch drag, and two-finger pinch-to-zoom
  const getPointerPairMetrics = () => {
    const pts = Array.from(activePointers.values());
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    return {
      dist: Math.hypot(dx, dy) || 1,
      midX: (pts[0].x + pts[1].x) / 2,
      midY: (pts[0].y + pts[1].y) / 2
    };
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }

    if (activePointers.size === 1) {
      isDragging = scale > 1.01;
      movedDuringPointer = false;
      wasPinching = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragOriginTx = tx;
      dragOriginTy = ty;
      if (isDragging) {
        stage.style.cursor = 'grabbing';
      }
    } else if (activePointers.size === 2) {
      isDragging = false;
      wasPinching = true;
      movedDuringPointer = true;
      const metrics = getPointerPairMetrics();
      pinchStartDist = metrics.dist;
      pinchStartScale = scale;
      pinchStartMidX = metrics.midX;
      pinchStartMidY = metrics.midY;
      pinchStartTx = tx;
      pinchStartTy = ty;
    }
  };

  const onPointerMove = (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2) {
      const metrics = getPointerPairMetrics();
      const nextScale = clampScale(pinchStartScale * (metrics.dist / pinchStartDist));
      const rect = stage.getBoundingClientRect();
      const startRelX = pinchStartMidX - (rect.left + rect.width / 2);
      const startRelY = pinchStartMidY - (rect.top + rect.height / 2);
      const ratio = nextScale / pinchStartScale;

      tx = startRelX - (startRelX - pinchStartTx) * ratio + (metrics.midX - pinchStartMidX);
      ty = startRelY - (startRelY - pinchStartTy) * ratio + (metrics.midY - pinchStartMidY);
      scale = nextScale;
      updateTransform(false);
      return;
    }

    if (activePointers.size === 1 && isDragging) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 4) {
        movedDuringPointer = true;
      }
      tx = dragOriginTx + dx;
      ty = dragOriginTy + dy;
      updateTransform(false);
    }
  };

  const onPointerUp = (e) => {
    activePointers.delete(e.pointerId);
    try {
      if (stage.hasPointerCapture && stage.hasPointerCapture(e.pointerId)) {
        stage.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (activePointers.size === 1) {
      // Transition cleanly from 2-finger pinch back to 1-finger pan
      const remaining = Array.from(activePointers.values())[0];
      isDragging = scale > 1.01;
      dragStartX = remaining.x;
      dragStartY = remaining.y;
      dragOriginTx = tx;
      dragOriginTy = ty;
      return;
    }

    if (activePointers.size === 0) {
      isDragging = false;
      if (scale <= 1.01) {
        stage.style.cursor = 'zoom-in';
      } else {
        stage.style.cursor = 'grab';
      }

      // Touch double-tap to zoom toggle
      if (e.pointerType === 'touch' && !movedDuringPointer && !wasPinching) {
        const now = Date.now();
        const dt = now - lastTapTime;
        const dist = Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY);
        if (dt > 0 && dt < 300 && dist < 36) {
          lastTapTime = 0;
          toggleZoomAt(e.clientX, e.clientY);
          return;
        }
        lastTapTime = now;
        lastTapX = e.clientX;
        lastTapY = e.clientY;
      }

      // Backdrop click closes lightbox when not dragging/pinching and clicking outside image
      if (!movedDuringPointer && !wasPinching && e.target === stage) {
        closePhotoLightbox();
      }
    }
  };

  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerUp);

  // Keyboard shortcuts
  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closePhotoLightbox();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setZoomAtPoint(scale + 0.5, undefined, undefined, true);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      setZoomAtPoint(scale - 0.5, undefined, undefined, true);
    } else if (e.key === '0') {
      e.preventDefault();
      setZoomAtPoint(1, undefined, undefined, true);
    } else if (slides.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      selectSlide((activeSlideIndex + 1) % slides.length);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const onResize = () => updateTransform(false);
  window.addEventListener('resize', onResize);

  // Initialize first slide and mount
  selectSlide(0);
  document.body.appendChild(overlay);
  closeBtn.focus();

  activeLightboxCleanup = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onResize);
    stage.removeEventListener('wheel', onWheel);
    img.removeEventListener('dblclick', onDblClick);
    stage.removeEventListener('pointerdown', onPointerDown);
    stage.removeEventListener('pointermove', onPointerMove);
    stage.removeEventListener('pointerup', onPointerUp);
    stage.removeEventListener('pointercancel', onPointerUp);

    if (overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
    document.body.style.overflow = prevBodyOverflow;
    document.documentElement.style.overflow = prevHtmlOverflow;

    if (previouslyFocused && document.contains(previouslyFocused)) {
      try {
        previouslyFocused.focus();
      } catch {
        // ignore focus restore failure
      }
    }
  };
}
