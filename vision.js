// vision.js — BenchBuddy Gemini Vision REST Client & Structured Hardware Triage
// API key is stored exclusively in browser localStorage and sent only to generativelanguage.googleapis.com.
// NEVER hardcode an API key or log it to the console.

import { CATEGORIES, VERDICTS } from './db.js';
import { dataUrlToBase64 } from './camera.js';

export const API_KEY_STORAGE_KEY = 'benchbuddy_gemini_api_key';
export const MODEL_STORAGE_KEY = 'benchbuddy_gemini_model';
export const CUSTOM_MODEL_STORAGE_KEY = 'benchbuddy_gemini_custom_model';
export const DEFAULT_MODEL = 'gemini-2.5-flash';

export const PRESET_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Recommended — Fast & Free Tier)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Higher Detail)' },
  { id: 'custom', label: 'Custom Model Override...' }
];

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const TEST_TIMEOUT_MS = 15000;
const ANALYZE_TIMEOUT_MS = 45000;

export const SYSTEM_INSTRUCTION = `You are an expert electronics workbench assistant helping an experienced maker identify mystery breakout boards, sensors, modules, and electronic components from photos.

Carefully read all IC package laser markings, silkscreen model numbers, crystal frequencies, pin header labels, voltage regulators, and PCB layout features across the provided front (and optional back) images, taking into account any user-supplied bag clue.

If chip markings are blurred or unreadable, state your best educated guess clearly in \`summary\` (e.g., "Likely a generic buck converter; chip markings blurred—verify regulator IC marking") rather than failing or hallucinating certainty.

Return ONLY valid JSON matching this exact structure:

* \`partName\`: Concise, recognizable common name of the module/board.
* \`mainChip\`: Primary IC(s) or active component markings visible or standard on this board (or "Unknown / Discrete" if none).
* \`category\`: Must be exactly one of: \`Microcontroller\`, \`Sensor\`, \`Power\`, \`Display\`, \`Wireless / RF\`, \`Motor / Driver\`, \`Audio\`, \`Interface / Adapter\`, \`Passive / Misc\`.
* \`summary\`: 1–2 plain-English sentences explaining clearly what this board does without marketing fluff.
* \`projectIdeas\`: 1–2 concrete, practical maker project uses (e.g., battery sensors, ESP32/Arduino gadgets, E-ink displays, home automation).
* \`specsAndPinout\`: Concise summary of supply voltage, communication bus (I2C, SPI, UART, GPIO, Analog), and key pin meanings visible on the board.
* \`logicVoltageWarning\`: Explicit safety note about 3.3V vs 5V power and logic compatibility (e.g., "Safe for 3.3V ESP32" or "WARNING: 5V logic output—use level shifter with 3.3V MCUs").
* \`verdict\`: Must be exactly \`KEEP\`, \`MAYBE\`, or \`TOSS\`. Be candid and practical! Flag crusty 12-year-old obsolete modules (like flaky early Bluetooth 2.0 boards, counterfeit Prolific USB-serial chips with broken Windows 11 drivers, or ancient Wi-Fi modules completely outclassed by a $3 ESP32) as \`TOSS\` or \`MAYBE\`.
* \`verdictReason\`: Direct 1-sentence justification for the KEEP, MAYBE, or TOSS rating.`;

/**
 * Structured error class for Gemini Vision and connectivity failures.
 */
export class VisionError extends Error {
  /**
   * @param {string | { code: string, message: string, hint?: string, status?: number }} codeOrOptions
   * @param {string} [message]
   * @param {{ hint?: string, status?: number, cause?: unknown }} [meta]
   */
  constructor(codeOrOptions, message = '', meta = {}) {
    const isObj = codeOrOptions && typeof codeOrOptions === 'object';
    const code = isObj ? codeOrOptions.code : codeOrOptions;
    const msg = isObj ? codeOrOptions.message : message;
    const hint = isObj ? (codeOrOptions.hint || '') : (meta.hint || '');
    const status = isObj ? (codeOrOptions.status || 0) : (meta.status || 0);

    super(msg || 'Gemini Vision request failed.');
    this.name = 'VisionError';
    this.code = code || 'API_ERROR';
    this.hint = hint;
    this.status = status;
    if (!isObj && meta && meta.cause !== undefined) {
      this.cause = meta.cause;
    }
  }
}

function getStorage() {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    // Storage access blocked
  }
  return null;
}

function readStorage(key) {
  const storage = getStorage();
  if (!storage) return '';
  try {
    return storage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeStorage(key, value) {
  const storage = getStorage();
  if (!storage) return;
  try {
    if (!value) {
      storage.removeItem(key);
    } else {
      storage.setItem(key, value);
    }
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
}

/**
 * Reads the stored Gemini API key from localStorage.
 * @returns {string}
 */
export function getApiKey() {
  return readStorage(API_KEY_STORAGE_KEY).trim();
}

/**
 * Saves or clears the Gemini API key in localStorage.
 * @param {string} key
 */
export function setApiKey(key) {
  const trimmed = typeof key === 'string' ? key.trim() : '';
  writeStorage(API_KEY_STORAGE_KEY, trimmed);
}

/**
 * Returns true if a non-empty Gemini API key is saved locally.
 * @returns {boolean}
 */
export function hasApiKey() {
  return Boolean(getApiKey());
}

/**
 * Normalizes a model name string (strips accidental leading "models/" prefix).
 * @param {string} raw
 * @returns {string}
 */
function normalizeModelName(raw) {
  return String(raw || '')
    .trim()
    .replace(/^models\//i, '');
}

/**
 * Reads the saved preset, custom model override, and effective Gemini model ID.
 * @returns {{ preset: string, customModel: string, effectiveModel: string }}
 */
export function getModelConfig() {
  const validPresetIds = new Set(PRESET_MODELS.map((m) => m.id));
  const rawPreset = readStorage(MODEL_STORAGE_KEY).trim();
  const customModel = normalizeModelName(readStorage(CUSTOM_MODEL_STORAGE_KEY));

  let preset = DEFAULT_MODEL;
  if (validPresetIds.has(rawPreset)) {
    preset = rawPreset;
  } else if (rawPreset) {
    // Legacy or direct custom model saved under MODEL_STORAGE_KEY
    preset = 'custom';
  }

  const effectiveCustom = customModel || (!validPresetIds.has(rawPreset) ? normalizeModelName(rawPreset) : '');
  const effectiveModel =
    preset === 'custom'
      ? effectiveCustom || DEFAULT_MODEL
      : preset || DEFAULT_MODEL;

  return {
    preset,
    customModel: effectiveCustom,
    effectiveModel
  };
}

/**
 * Saves preset and optional custom model override cleanly to localStorage.
 * @param {{ preset?: string, customModel?: string }} config
 * @returns {{ preset: string, customModel: string, effectiveModel: string }}
 */
export function setModelConfig({ preset, customModel } = {}) {
  const validPresetIds = new Set(PRESET_MODELS.map((m) => m.id));

  if (preset !== undefined) {
    const cleanPreset = String(preset || '').trim();
    const resolvedPreset = validPresetIds.has(cleanPreset) ? cleanPreset : DEFAULT_MODEL;
    writeStorage(MODEL_STORAGE_KEY, resolvedPreset);
  }

  if (customModel !== undefined) {
    const cleanCustom = normalizeModelName(customModel);
    writeStorage(CUSTOM_MODEL_STORAGE_KEY, cleanCustom);
  }

  return getModelConfig();
}

/**
 * Returns the currently effective Gemini model ID.
 * @returns {string}
 */
export function getSelectedModel() {
  return getModelConfig().effectiveModel;
}

/**
 * Removes any accidental occurrence of the API key from error strings before surfacing to UI.
 * @param {string} text
 * @param {string} key
 * @returns {string}
 */
function scrubKey(text, key) {
  const str = String(text || '');
  if (!key) return str;
  return str.split(key).join('[REDACTED]');
}

/**
 * Checks browser offline state.
 * @returns {boolean}
 */
function isBrowserOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * Performs a fetch POST to Gemini with AbortController timeout and uniform error mapping.
 * @param {{ apiKey: string, model: string, body: object, timeoutMs: number }} params
 * @returns {Promise<object>}
 */
async function postToGemini({ apiKey, model, body, timeoutMs }) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new VisionError(
      'MISSING_KEY',
      'No Gemini API key is configured yet.',
      { hint: 'Open Settings (Gear icon) and paste your free Google AI Studio API key.' }
    );
  }

  if (isBrowserOffline()) {
    throw new VisionError(
      'OFFLINE',
      'You appear to be offline.',
      { hint: 'Reconnect to Wi-Fi or mobile data to run AI triage, or use Manual Entry while offline.' }
    );
  }

  const effectiveModel = normalizeModelName(model) || DEFAULT_MODEL;
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(effectiveModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timeoutId = null;

  if (controller) {
    timeoutId = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
  }

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
      signal: controller ? controller.signal : undefined
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new VisionError(
        'NETWORK',
        'Gemini took too long to respond and the request timed out.',
        { hint: 'Check your connection and try again, or switch to Gemini 2.5 Flash for faster responses.' }
      );
    }
    if (isBrowserOffline()) {
      throw new VisionError(
        'OFFLINE',
        'Lost internet connection while contacting Gemini.',
        { hint: 'Reconnect to the internet to analyze photos, or use Manual Entry.' }
      );
    }
    throw new VisionError(
      'NETWORK',
      'Network error while reaching the Gemini API.',
      { hint: 'Check your Wi-Fi/cellular connection or firewall and try again.' }
    );
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const status = response.status;
    const apiMessage = scrubKey(payload?.error?.message || '', cleanKey);

    if (status === 400 || status === 401 || status === 403) {
      throw new VisionError(
        'INVALID_KEY',
        apiMessage || 'Your Gemini API key was rejected or is invalid.',
        {
          status,
          hint: 'Double-check your API key in Settings (aistudio.google.com/apikey) with no extra spaces.'
        }
      );
    }

    if (status === 404) {
      throw new VisionError(
        'MODEL_NOT_FOUND',
        `Model "${effectiveModel}" was not found or is unavailable for this API key.`,
        {
          status,
          hint: 'Open Settings and switch back to Gemini 2.5 Flash or verify your custom model ID.'
        }
      );
    }

    if (status === 429) {
      throw new VisionError(
        'QUOTA',
        'Gemini rate limit or quota reached.',
        {
          status,
          hint: 'Wait 30–60 seconds and retry, or switch to Gemini 2.5 Flash for a higher free-tier limit.'
        }
      );
    }

    throw new VisionError(
      'API_ERROR',
      apiMessage || `Gemini API returned HTTP ${status}.`,
      {
        status,
        hint: 'Google AI services may be temporarily busy. Please try again in a moment.'
      }
    );
  }

  if (!payload || typeof payload !== 'object') {
    throw new VisionError(
      'PARSE_ERROR',
      'Received an empty or invalid response from Gemini.',
      { hint: 'Try running the scan again.' }
    );
  }

  return payload;
}

/**
 * Tests connectivity and credentials against the selected Gemini model.
 * @param {{ apiKey?: string, model?: string }} [options]
 * @returns {Promise<{ ok: true, model: string, latencyMs: number }>}
 */
export async function testGeminiConnection({ apiKey, model } = {}) {
  const key = apiKey !== undefined ? String(apiKey).trim() : getApiKey();
  const effectiveModel = normalizeModelName(model !== undefined ? model : getSelectedModel()) || DEFAULT_MODEL;

  const start = typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

  await postToGemini({
    apiKey: key,
    model: effectiveModel,
    timeoutMs: TEST_TIMEOUT_MS,
    body: {
      contents: [
        {
          role: 'user',
          parts: [{ text: 'Reply with JSON: {"status":"ok"}' }]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: 32,
        temperature: 0
      }
    }
  });

  const end = typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

  return {
    ok: true,
    model: effectiveModel,
    latencyMs: Math.max(1, Math.round(end - start))
  };
}

/**
 * Extracts text content from a Gemini generateContent response, skipping internal thought parts.
 * @param {object} payload
 * @returns {string}
 */
function extractResponseText(payload) {
  const candidates = Array.isArray(payload?.candidates) ? payload.candidates : [];
  if (candidates.length === 0) {
    const blockReason = payload?.promptFeedback?.blockReason;
    if (blockReason) {
      throw new VisionError(
        'API_ERROR',
        `Gemini could not analyze this image (${blockReason}).`,
        { hint: 'Try retaking the photo on a clean workbench surface.' }
      );
    }
    throw new VisionError(
      'PARSE_ERROR',
      'Gemini returned no candidate response.',
      { hint: 'Please try scanning again.' }
    );
  }

  const candidate = candidates[0];
  const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
  const visibleTexts = parts
    .filter((p) => p && typeof p.text === 'string' && !p.thought)
    .map((p) => p.text);

  if (visibleTexts.length > 0) {
    return visibleTexts.join('\n').trim();
  }

  // Fallback if all text parts lacked the thought distinction
  const anyTexts = parts
    .filter((p) => p && typeof p.text === 'string')
    .map((p) => p.text);

  if (anyTexts.length > 0) {
    return anyTexts.join('\n').trim();
  }

  const finishReason = candidate?.finishReason || 'UNKNOWN';
  throw new VisionError(
    'PARSE_ERROR',
    `Gemini returned an empty response (finish reason: ${finishReason}).`,
    { hint: 'Try retaking the photo with clearer lighting and focus.' }
  );
}

/**
 * Robustly parses JSON from Gemini output, handling optional markdown code fences.
 * @param {string} rawText
 * @returns {Record<string, unknown>}
 */
function parseStructuredJson(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    throw new VisionError(
      'PARSE_ERROR',
      'Gemini returned blank text instead of JSON.',
      { hint: 'Try scanning again or switch to Gemini 2.5 Flash.' }
    );
  }

  // 1. Direct parse
  try {
    const direct = JSON.parse(text);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct;
    }
  } catch {
    // Try fenced extraction next
  }

  // 2. Strip markdown ```json ... ``` fences
  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fencedMatch && fencedMatch[1]) {
    try {
      const parsed = JSON.parse(fencedMatch[1].trim());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // Try brace slicing next
    }
  }

  // 3. Slice from first '{' to last '}'
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const sliced = JSON.parse(text.slice(firstBrace, lastBrace + 1));
      if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
        return sliced;
      }
    } catch {
      // Fall through to error
    }
  }

  throw new VisionError(
    'PARSE_ERROR',
    'Could not parse Gemini response as valid component JSON.',
    { hint: 'Retry the scan. If using a custom model, ensure it supports structured JSON output.' }
  );
}

/**
 * Converts a model field value into a clean string.
 * @param {unknown} value
 * @param {string} fallback
 * @returns {string}
 */
function cleanStringField(value, fallback = '') {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || fallback;
  }
  if (Array.isArray(value)) {
    const joined = value
      .map((item) => (typeof item === 'string' ? item.trim() : String(item || '').trim()))
      .filter(Boolean)
      .join('; ');
    return joined || fallback;
  }
  if (value !== null && value !== undefined) {
    const str = String(value).trim();
    return str || fallback;
  }
  return fallback;
}

/**
 * Normalizes category strictly to one of CATEGORIES.
 * @param {unknown} raw
 * @returns {string}
 */
function normalizeCategory(raw) {
  const str = cleanStringField(raw, '');
  if (!str) return 'Passive / Misc';

  const exact = CATEGORIES.find((c) => c === str);
  if (exact) return exact;

  const lower = str.toLowerCase();
  const ci = CATEGORIES.find((c) => c.toLowerCase() === lower);
  if (ci) return ci;

  if (/mcu|microcontroller|esp32|esp8266|arduino|stm32|rp2040|attiny|dev\s*board/i.test(lower)) {
    return 'Microcontroller';
  }
  if (/sensor|temp|humid|imu|gyro|accel|baro|ultrasonic|pir|tof|lidar|hall|gas/i.test(lower)) {
    return 'Sensor';
  }
  if (/power|buck|boost|charger|lipo|regulator|ldo|bms|dc-dc|voltage|solar/i.test(lower)) {
    return 'Power';
  }
  if (/display|oled|lcd|tft|e-?ink|epaper|matrix|7-?seg|screen/i.test(lower)) {
    return 'Display';
  }
  if (/wireless|rf|wifi|wi-fi|bluetooth|ble|lora|zigbee|nrf|radio|gps|nfc|rfid|433/i.test(lower)) {
    return 'Wireless / RF';
  }
  if (/motor|driver|servo|stepper|h-?bridge|esc|relay|mosfet|solenoid/i.test(lower)) {
    return 'Motor / Driver';
  }
  if (/audio|amp|speaker|mic|dac|i2s|mp3|buzzer|dfplayer/i.test(lower)) {
    return 'Audio';
  }
  if (/interface|adapter|uart|usb|serial|ftdi|ch340|cp210|level\s*shift|i2c|spi|can|rs485|breakout/i.test(lower)) {
    return 'Interface / Adapter';
  }
  return 'Passive / Misc';
}

/**
 * Normalizes verdict strictly to one of VERDICTS.
 * @param {unknown} raw
 * @returns {string}
 */
function normalizeVerdict(raw) {
  const upper = cleanStringField(raw, '').toUpperCase();
  if (VERDICTS.includes(upper)) {
    return upper;
  }
  if (upper.includes('KEEP')) return 'KEEP';
  if (upper.includes('TOSS') || upper.includes('DISCARD') || upper.includes('TRASH')) return 'TOSS';
  return 'MAYBE';
}

/**
 * Analyzes Front (and optional Back) circuit board photos with Gemini Vision and returns structured triage data.
 *
 * @param {{
 *   frontImageDataUrl: string,
 *   backImageDataUrl?: string,
 *   clue?: string,
 *   apiKey?: string,
 *   model?: string
 * }} options
 * @returns {Promise<{
 *   partName: string,
 *   mainChip: string,
 *   category: string,
 *   summary: string,
 *   projectIdeas: string,
 *   specsAndPinout: string,
 *   logicVoltageWarning: string,
 *   verdict: string,
 *   verdictReason: string
 * }>}
 */
export async function analyzeBoardImages({
  frontImageDataUrl,
  backImageDataUrl = '',
  clue = '',
  apiKey,
  model
} = {}) {
  if (typeof frontImageDataUrl !== 'string' || !frontImageDataUrl.trim()) {
    throw new VisionError(
      'MISSING_IMAGE',
      'A Front photo of the board is required before running AI analysis.',
      { hint: 'Tap "Take Photo" or "Choose from Gallery" on the Front slot first.' }
    );
  }

  let frontInline;
  try {
    frontInline = dataUrlToBase64(frontImageDataUrl);
  } catch (err) {
    throw new VisionError(
      'MISSING_IMAGE',
      'The Front photo could not be encoded for analysis.',
      { hint: 'Please retake or re-select the Front photo.', cause: err }
    );
  }

  let backInline = null;
  if (typeof backImageDataUrl === 'string' && backImageDataUrl.trim()) {
    try {
      backInline = dataUrlToBase64(backImageDataUrl);
    } catch {
      // Ignore malformed optional back image rather than aborting scan
      backInline = null;
    }
  }

  const key = apiKey !== undefined ? String(apiKey).trim() : getApiKey();
  const effectiveModel = normalizeModelName(model !== undefined ? model : getSelectedModel()) || DEFAULT_MODEL;
  const trimmedClue = typeof clue === 'string' ? clue.trim() : '';

  const promptLines = [
    backInline
      ? 'Analyze this electronic module/circuit board using BOTH photos: Image 1 is the FRONT of the board, and Image 2 is the BACK of the board (check underside silkscreen, pinout labels, and part numbers).'
      : 'Analyze this electronic module/circuit board from the provided FRONT photo.'
  ];

  if (trimmedClue) {
    promptLines.push(`User-provided bag sticker / clue: "${trimmedClue}"`);
  } else {
    promptLines.push('No bag sticker clue was provided.');
  }

  promptLines.push(
    'Return ONLY valid JSON with all 9 required fields: partName, mainChip, category, summary, projectIdeas, specsAndPinout, logicVoltageWarning, verdict, verdictReason.'
  );

  const userParts = [
    { text: promptLines.join('\n') },
    {
      inlineData: {
        mimeType: frontInline.mimeType,
        data: frontInline.data
      }
    }
  ];

  if (backInline) {
    userParts.push({
      inlineData: {
        mimeType: backInline.mimeType,
        data: backInline.data
      }
    });
  }

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      partName: { type: 'STRING' },
      mainChip: { type: 'STRING' },
      category: { type: 'STRING', enum: [...CATEGORIES] },
      summary: { type: 'STRING' },
      projectIdeas: { type: 'STRING' },
      specsAndPinout: { type: 'STRING' },
      logicVoltageWarning: { type: 'STRING' },
      verdict: { type: 'STRING', enum: [...VERDICTS] },
      verdictReason: { type: 'STRING' }
    },
    required: [
      'partName',
      'mainChip',
      'category',
      'summary',
      'projectIdeas',
      'specsAndPinout',
      'logicVoltageWarning',
      'verdict',
      'verdictReason'
    ]
  };

  const payload = await postToGemini({
    apiKey: key,
    model: effectiveModel,
    timeoutMs: ANALYZE_TIMEOUT_MS,
    body: {
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }]
      },
      contents: [
        {
          role: 'user',
          parts: userParts
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema,
        temperature: 0.2
      }
    }
  });

  const rawText = extractResponseText(payload);
  const parsed = parseStructuredJson(rawText);

  return {
    partName: cleanStringField(parsed.partName, 'Unidentified Circuit Board'),
    mainChip: cleanStringField(parsed.mainChip, 'Unknown / Discrete'),
    category: normalizeCategory(parsed.category),
    summary: cleanStringField(
      parsed.summary,
      'Could not determine full function from the photo; verify chip markings manually.'
    ),
    projectIdeas: cleanStringField(parsed.projectIdeas, 'General workbench prototyping once pinout is verified.'),
    specsAndPinout: cleanStringField(parsed.specsAndPinout, 'Verify supply voltage and pin labels on PCB silkscreen before powering.'),
    logicVoltageWarning: cleanStringField(
      parsed.logicVoltageWarning,
      'Verify 3.3V vs 5V supply and logic levels before connecting to a microcontroller.'
    ),
    verdict: normalizeVerdict(parsed.verdict),
    verdictReason: cleanStringField(
      parsed.verdictReason,
      'Review board condition and chip markings to decide whether to keep or discard.'
    )
  };
}
