/**
 * BenchBuddy v2.0 — AI Project-Planner Markdown, Clipboard & CSV Export Layer
 *
 * Generates token-efficient Markdown catalogs (`my_parts_inventory_YYYY-MM-DD.md`)
 * tailored for Gemini / AI project planning, supports 1-tap clipboard copy with
 * mobile WebView fallback, and exports RFC-4180 UTF-8 BOM CSV spreadsheets.
 */

import { getEffectiveStatus, formatBinNumber, formatPartId } from './db.js';

/**
 * Formats a Date (or date-like value) into a local `YYYY-MM-DD` string.
 * @param {Date | string | number} [date]
 * @returns {string}
 */
function formatLocalDate(date = new Date()) {
  const parsed = date instanceof Date ? date : new Date(date);
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Safely extracts and normalizes a 2-digit bin string (`01`–`99`).
 * @param {Record<string, any>} part
 * @returns {string}
 */
function safeBinNumber(part) {
  return formatBinNumber(part?.binNumber);
}

/**
 * Safely extracts and normalizes a 4-digit part ID (`0001`–`9999`),
 * remaining resilient if a plain test object has an unusual ID.
 * @param {Record<string, any>} part
 * @returns {string}
 */
function safePartId(part) {
  const formatted = formatPartId(part?.id);
  if (formatted) return formatted;
  const raw = part?.id === undefined || part?.id === null ? '' : String(part.id).trim();
  return raw || '0000';
}

/**
 * Safely parses a part's quantity as a non-negative integer.
 * Explicit `0` / `'0'` / negative values resolve to `0`; omitted values default to `1`.
 * @param {Record<string, any>} part
 * @returns {number}
 */
function safeQuantity(part) {
  if (!part || part.quantity === undefined || part.quantity === null || part.quantity === '') {
    return 1;
  }
  const num = Number(part.quantity);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.floor(num));
}

/**
 * Safely extracts an uppercase verdict (`KEEP`, `MAYBE`, `TOSS`).
 * @param {Record<string, any>} part
 * @returns {string}
 */
function safeVerdict(part) {
  if (typeof part?.verdict !== 'string') return 'MAYBE';
  const upper = part.verdict.trim().toUpperCase();
  if (upper === 'KEEP' || upper === 'MAYBE' || upper === 'TOSS') return upper;
  return upper || 'MAYBE';
}

/**
 * Computes the effective availability status of a part, resilient to plain objects.
 * @param {Record<string, any>} part
 * @returns {string}
 */
function safeStatus(part) {
  const qty = safeQuantity(part);
  return getEffectiveStatus({
    quantity: qty,
    statusTag: part?.statusTag,
  });
}

/**
 * Collapses newlines and excessive whitespace for clean single-line Markdown text.
 * @param {unknown} value
 * @returns {string}
 */
function cleanInlineText(value) {
  if (value === undefined || value === null) return '';
  return String(value)
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Escapes a value for safe inclusion inside a Markdown table cell.
 * @param {unknown} value
 * @param {string} [fallback='—']
 * @returns {string}
 */
function escapeMdCell(value, fallback = '—') {
  const cleaned = cleanInlineText(value);
  if (!cleaned) return fallback;
  return cleaned.replace(/\|/g, '\\|');
}

/**
 * Escapes a value according to RFC-4180 CSV rules.
 * Quotes fields containing commas, double quotes, CR, or LF, doubling internal quotes.
 * @param {unknown} value
 * @returns {string}
 */
function escapeCsvField(value) {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Triggers a client-side file download from a Blob when running in a browser DOM.
 * @param {Blob} blob
 * @param {string} filename
 */
function triggerBlobDownload(blob, filename) {
  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';

  const parent = document.body || document.documentElement;
  if (parent) {
    parent.appendChild(link);
  }
  try {
    link.click();
  } finally {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
    setTimeout(() => {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // Ignore URL cleanup errors
      }
    }, 1000);
  }
}

/**
 * Filters and sorts BenchBuddy v2 part records for AI project-planning export.
 *
 * - Default (`includeTossAndOutOfStock: false`): includes only `KEEP` or `MAYBE`
 *   parts with `Number(quantity) > 0`.
 * - Toggle (`includeTossAndOutOfStock: true`): includes ALL parts.
 * - Strictly sorted ascending by `Number(binNumber)` (`01`->`99`), then `Number(id)` (`0001`->`9999`).
 *
 * @param {Array<Record<string, any>>} parts
 * @param {{ includeTossAndOutOfStock?: boolean }} [options]
 * @returns {{
 *   parts: Array<Record<string, any>>,
 *   totalCount: number,
 *   includedCount: number,
 *   availableCount: number,
 *   binCount: number,
 *   excludedCount: number,
 * }}
 */
export function filterAndSortForAiExport(parts, { includeTossAndOutOfStock = false } = {}) {
  const list = Array.isArray(parts) ? parts.filter((p) => p && typeof p === 'object') : [];

  const filtered = includeTossAndOutOfStock
    ? list.slice()
    : list.filter((part) => {
        const verdict = safeVerdict(part);
        const qty = safeQuantity(part);
        return (verdict === 'KEEP' || verdict === 'MAYBE') && qty > 0;
      });

  const filteredSorted = filtered.sort((a, b) => {
    const binA = Number(safeBinNumber(a)) || 0;
    const binB = Number(safeBinNumber(b)) || 0;
    if (binA !== binB) return binA - binB;

    const idA = Number(safePartId(a)) || 0;
    const idB = Number(safePartId(b)) || 0;
    if (idA !== idB) return idA - idB;

    return safePartId(a).localeCompare(safePartId(b));
  });

  let availableCount = 0;
  const distinctBins = new Set();

  for (const part of filteredSorted) {
    const qty = safeQuantity(part);
    if (qty > 0 && part.statusTag !== 'Reserved / In Project') {
      availableCount += 1;
    }
    distinctBins.add(safeBinNumber(part));
  }

  return {
    parts: filteredSorted,
    totalCount: list.length,
    includedCount: filteredSorted.length,
    availableCount,
    binCount: distinctBins.size,
    excludedCount: list.length - filteredSorted.length,
  };
}

/**
 * Generates the token-efficient AI Project-Planner Markdown catalog
 * (`my_parts_inventory_YYYY-MM-DD.md`) matching BenchBuddy v2.0 SPEC Section 7.
 *
 * @param {Array<Record<string, any>>} parts
 * @param {{ includeTossAndOutOfStock?: boolean, date?: Date | string | number }} [options]
 * @returns {{
 *   markdown: string,
 *   filename: string,
 *   includedCount: number,
 *   availableCount: number,
 *   binCount: number,
 *   excludedCount: number,
 *   charCount: number,
 * }}
 */
export function generateInventoryMarkdown(
  parts,
  { includeTossAndOutOfStock = false, date = new Date() } = {}
) {
  const {
    parts: sortedParts,
    totalCount,
    includedCount,
    availableCount,
    binCount,
    excludedCount,
  } = filterAndSortForAiExport(parts, { includeTossAndOutOfStock });

  const dateStr = formatLocalDate(date);
  const filename = `my_parts_inventory_${dateStr}.md`;
  const toggleSuffix = includeTossAndOutOfStock ? ' (includes TOSS / Out-of-Stock items)' : '';

  const lines = [
    '# My Electronics Workbench Inventory',
    `*Generated by BenchBuddy v2.0 on ${dateStr} | Available Active Parts: ${availableCount} across ${binCount} Bins${toggleSuffix}*`,
    '',
    '> **Instructions for AI Assistant (Gemini / Project Planner):**',
    '> Below is my complete physical workbench inventory of electronic modules, microcontrollers, sensors, displays, and power components.',
    '> When I describe a project I want to build:',
    '> 1. **Check Available Stock First:** Recommend parts I already own (`Qty > 0` and Status `Available`), citing their exact **`Bin ##`** and **`Part #0000`** so I can pull the exact bags out of my bins in seconds.',
    '> 2. **Verify Electrical Compatibility:** Cross-check `Operating Voltage`, `Interface Bus`, and `3.3V vs 5V Logic Warnings` across all recommended modules so nothing gets fried (let me know if I need a regulator or logic-level shifter from my bins).',
    '> 3. **Identify Missing Parts to Order:** Clearly separate what I already have on my workbench from any missing parts, batteries, enclosures, or passives I still need to buy.',
    '',
    '## Quick Summary Index (Sorted by Bin & Part #)',
    '',
  ];

  if (sortedParts.length === 0) {
    if (totalCount === 0) {
      lines.push(
        '*No components are currently saved in this BenchBuddy inventory. Scan or add parts in BenchBuddy v2.0 and re-export.*'
      );
    } else {
      lines.push(
        `*No active available components matched the current export filter (${excludedCount} ${
          excludedCount === 1 ? 'item was' : 'items were'
        } excluded as TOSS or Out of Stock). Enable "Include TOSS / Out-of-Stock items" to export all ${totalCount} saved parts.*`
      );
    }
    lines.push('');

    const markdown = lines.join('\n');
    return {
      markdown,
      filename,
      includedCount,
      availableCount,
      binCount,
      excludedCount,
      charCount: markdown.length,
    };
  }

  lines.push(
    '| Bin | Part # | Qty | Status | Category | Part Name | Main Chip | Voltage | Bus / Interface |'
  );
  lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |');

  for (const part of sortedParts) {
    const bin = safeBinNumber(part);
    const id = safePartId(part);
    const qty = safeQuantity(part);
    const status = safeStatus(part);
    const category = escapeMdCell(part.category, 'Passive / Misc');
    const partName = escapeMdCell(part.partName, 'Unnamed Component');
    const mainChip = escapeMdCell(part.mainChip, '—');
    const operatingVoltage = escapeMdCell(part.operatingVoltage, '—');
    const interfaceBus = escapeMdCell(part.interfaceBus, '—');

    lines.push(
      `| Bin ${bin} | #${id} | ${qty} | ${escapeMdCell(status, 'Available')} | ${category} | ${partName} | ${mainChip} | ${operatingVoltage} | ${interfaceBus} |`
    );
  }

  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('## Detailed Component Specifications & Pinout Notes');
  lines.push('');

  for (let i = 0; i < sortedParts.length; i++) {
    const part = sortedParts[i];
    const bin = safeBinNumber(part);
    const id = safePartId(part);
    const qty = safeQuantity(part);
    const status = safeStatus(part);
    const verdict = safeVerdict(part);
    const category = cleanInlineText(part.category) || 'Passive / Misc';
    const partName = cleanInlineText(part.partName) || 'Unnamed Component';
    const mainChip = cleanInlineText(part.mainChip) || 'Unknown / Discrete';
    const operatingVoltage = cleanInlineText(part.operatingVoltage);
    const logicVoltageWarning = cleanInlineText(part.logicVoltageWarning);
    const interfaceBus = cleanInlineText(part.interfaceBus);
    const specsAndPinout = cleanInlineText(part.specsAndPinout);
    const summary = cleanInlineText(part.summary);
    const projectIdeas = cleanInlineText(part.projectIdeas);
    const personalNotes = cleanInlineText(part.personalNotes);

    lines.push(`### [Bin ${bin} • #${id}] ${partName} (Qty: ${qty} — ${status})`);
    lines.push(`- **Category:** ${category} | **Verdict:** ${verdict} | **Main Chip:** ${mainChip}`);

    const voltageParts = [operatingVoltage, logicVoltageWarning].filter(Boolean);
    if (voltageParts.length > 0) {
      lines.push(`- **Voltage & Logic Safety:** ${voltageParts.join(' | ')}`);
    }

    const interfaceParts = [interfaceBus, specsAndPinout].filter(Boolean);
    if (interfaceParts.length > 0) {
      lines.push(`- **Interface / Pinout:** ${interfaceParts.join(' | ')}`);
    }

    if (summary) {
      lines.push(`- **Summary:** ${summary}`);
    }

    if (projectIdeas) {
      lines.push(`- **Project Ideas:** ${projectIdeas}`);
    }

    if (personalNotes) {
      lines.push(`- **Personal Notes:** ${personalNotes}`);
    }

    if (i < sortedParts.length - 1) {
      lines.push('');
    }
  }

  lines.push('');
  const markdown = lines.join('\n');

  return {
    markdown,
    filename,
    includedCount,
    availableCount,
    binCount,
    excludedCount,
    charCount: markdown.length,
  };
}

/**
 * Generates an RFC-4180 CSV spreadsheet with UTF-8 BOM (`\uFEFF`) for Windows Excel.
 *
 * @param {Array<Record<string, any>>} parts
 * @param {{ includeTossAndOutOfStock?: boolean, date?: Date | string | number }} [options]
 * @returns {{
 *   csv: string,
 *   filename: string,
 *   includedCount: number,
 *   binCount: number,
 * }}
 */
export function generateInventoryCsv(
  parts,
  { includeTossAndOutOfStock = false, date = new Date() } = {}
) {
  const { parts: sortedParts, includedCount, binCount } = filterAndSortForAiExport(parts, {
    includeTossAndOutOfStock,
  });

  const dateStr = formatLocalDate(date);
  const filename = `my_parts_inventory_${dateStr}.csv`;

  const headers = [
    'Bin',
    'Part #',
    'Qty',
    'Status',
    'Verdict',
    'Category',
    'Part Name',
    'Main Chip',
    'Operating Voltage',
    'Interface Bus',
    'Logic Voltage Warning',
    'Summary',
    'Specs & Pinout',
    'Project Ideas',
    'Personal Notes',
    'Clue Used',
    'Updated At',
  ];

  const rows = [headers.map(escapeCsvField).join(',')];

  for (const part of sortedParts) {
    const bin = safeBinNumber(part);
    const id = safePartId(part);
    const qty = safeQuantity(part);
    const status = safeStatus(part);
    const verdict = safeVerdict(part);

    const fields = [
      `Bin ${bin}`,
      `#${id}`,
      String(qty),
      status,
      verdict,
      part.category || 'Passive / Misc',
      part.partName || '',
      part.mainChip || '',
      part.operatingVoltage || '',
      part.interfaceBus || '',
      part.logicVoltageWarning || '',
      part.summary || '',
      part.specsAndPinout || '',
      part.projectIdeas || '',
      part.personalNotes || '',
      part.clueUsed || '',
      part.updatedAt || '',
    ];

    rows.push(fields.map(escapeCsvField).join(','));
  }

  const csv = `\uFEFF${rows.join('\r\n')}\r\n`;

  return {
    csv,
    filename,
    includedCount,
    binCount,
  };
}

/**
 * Generates the AI Project-Planner Markdown catalog and triggers a `.md` file download
 * when running in a browser context.
 *
 * @param {Array<Record<string, any>>} parts
 * @param {{ includeTossAndOutOfStock?: boolean, date?: Date | string | number }} [options]
 * @returns {{
 *   markdown: string,
 *   filename: string,
 *   includedCount: number,
 *   availableCount: number,
 *   binCount: number,
 *   excludedCount: number,
 *   charCount: number,
 * }}
 */
export function downloadInventoryMarkdown(parts, options = {}) {
  const result = generateInventoryMarkdown(parts, options);
  if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
    const blob = new Blob([result.markdown], { type: 'text/markdown;charset=utf-8' });
    triggerBlobDownload(blob, result.filename);
  }
  return result;
}

/**
 * Generates the AI Project-Planner Markdown catalog and copies it to the clipboard,
 * using `navigator.clipboard.writeText` with a hidden `<textarea>` + `execCommand('copy')`
 * fallback for Android WebViews and older browser contexts.
 *
 * @param {Array<Record<string, any>>} parts
 * @param {{ includeTossAndOutOfStock?: boolean, date?: Date | string | number }} [options]
 * @returns {Promise<{
 *   ok: boolean,
 *   markdown: string,
 *   filename: string,
 *   includedCount: number,
 *   availableCount: number,
 *   binCount: number,
 *   excludedCount: number,
 *   charCount: number,
 * }>}
 */
export async function copyInventoryMarkdownToClipboard(parts, options = {}) {
  const result = generateInventoryMarkdown(parts, options);
  let copied = false;

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(result.markdown);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied && typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = result.markdown;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';

    const parent = document.body || document.documentElement;
    if (parent) {
      parent.appendChild(textarea);
    }

    try {
      textarea.focus();
      textarea.select();
      if (typeof textarea.setSelectionRange === 'function') {
        textarea.setSelectionRange(0, textarea.value.length);
      }
      copied = Boolean(
        typeof document.execCommand === 'function' && document.execCommand('copy')
      );
    } finally {
      if (textarea.parentNode) {
        textarea.parentNode.removeChild(textarea);
      }
    }
  }

  if (!copied) {
    throw new Error(
      'Unable to access clipboard in this browser context. Use Download .md instead.'
    );
  }

  return {
    ok: true,
    ...result,
  };
}

/**
 * Generates the RFC-4180 CSV spreadsheet and triggers a `.csv` file download
 * when running in a browser context.
 *
 * @param {Array<Record<string, any>>} parts
 * @param {{ includeTossAndOutOfStock?: boolean, date?: Date | string | number }} [options]
 * @returns {{
 *   csv: string,
 *   filename: string,
 *   includedCount: number,
 *   binCount: number,
 * }}
 */
export function downloadInventoryCsv(parts, options = {}) {
  const result = generateInventoryCsv(parts, options);
  if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
    const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8' });
    triggerBlobDownload(blob, result.filename);
  }
  return result;
}
