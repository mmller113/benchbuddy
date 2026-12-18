# BenchBuddy v2.0 — AI Electronics Workbench Triage, Bin Organizer & AI Project Planner PWA

**BenchBuddy v2.0** is a fast, zero-bloat, offline-capable Progressive Web App (PWA) for organizing mystery electronics breakout boards, sensors, displays, power modules, and microcontrollers — and turning your physical parts bins into an AI-ready inventory for planning new builds.

> **New here or upgrading from v1? Read the click-by-click [SETUP_GUIDE.md](./SETUP_GUIDE.md)** — written specifically for a **Windows Laptop** and **Google Pixel 9 Pro** with zero command-line or Git experience required.

---

## Key Features

* **AI Vision Triage (Gemini Vision):** Snap a macro photo of the **Front** (and optional **Back**) of any mystery board plus an optional voice-dictated bag sticker clue. Gemini reads IC laser markings, silkscreen model numbers, and pinouts to return 11 structured fields:
  * Recognizable Part Name, Main Chip / IC, and Category
  * **Operating Voltage** (e.g., `3.3V Only`, `5V USB In -> 3.3V Out`) & **Interface / Bus** (`I2C`, `SPI`, `UART`, `GPIO / PWM`, etc.)
  * Explicit **3.3V vs. 5V logic voltage safety warning**
  * Plain-English summary, practical maker project ideas, and key specs/pinout
  * Candid **`KEEP`** / **`MAYBE`** / **`TOSS`** obsolescence verdict with justification
* **Sequential 4-Digit Part Numbers (`#0001`–`#9999`) & Sticky 2-Digit Bins (`Bin 01`–`Bin 99`):**
  * Strictly upward `Highest + 1` auto-increment (never backfills deleted gaps) so new anti-static bags always drop cleanly at the back of a bin in numerical order.
  * Sticky bin memory (`benchbuddy_last_bin`) pre-fills your active bin across rapid batch scans, with large `48px+` **`[ - ]`** / **`[ + ]`** steppers.
  * Write **ONLY `#0014`** on the bag (never the bin #) so bags can be reorganized across bins anytime without crossing out Sharpie labels.
* **AI Project-Planner Export (`my_parts_inventory.md` + 1-Tap Clipboard Copy + `.csv`):**
  * Generates a clean, token-efficient Markdown catalog sorted by `Bin ##` and `#0000`, complete with AI Planner instructions, Quick Summary Index table, and detailed specs/pinouts/voltage warnings.
  * Excludes `TOSS` and `Out of Stock (0)` items by default (with an optional toggle to include all).
  * 1-tap **Copy Inventory for AI Chat** (Pixel 9 Pro), **Download `my_parts_inventory.md`** (Windows/Desktop), or **Download `.CSV` (Excel)**.
* **Dynamic Bin Pills & Live Stock Tracking:**
  * Tap any populated Bin Pill (`Bin 01 (14)`, `Bin 02 (9)`, …) to filter and auto-sort in exact `#0001 -> #9999` physical bag order.
  * Adjust **`[ - ] Qty [ + ]`** and toggle **`Available` / `Reserved / In Project`** directly on inventory cards (auto-badges **`Out of Stock (0)`** when quantity reaches `0`).
* **Live Gemini Model Discovery & Resilient Offline PWA:**
  * Defaults to **`gemini-3.5-flash-lite`** (with automatic migration of legacy `gemini-2.5-*` presets), plus a **"Load Models for My Key"** button in Settings that queries Google AI Studio live for every active model enabled on your API key.
  * Client-side `1600px` / `0.82` JPEG Canvas compression (~150–300 KB) + pinch/wheel zoom photo lightbox.
  * 100% client-side privacy: IndexedDB (`BenchBuddyDB_v2`) for inventory & photos, `localStorage` (`benchbuddy_gemini_api_key`) for your API key, double-confirmed **Factory Reset**, and portable **`.zip` Full Vault Backups** (`BenchBuddy_v2_Backup_YYYY-MM-DD_XXparts.zip`).

---

## Architecture

* **Hosting:** 100% static files designed for **GitHub Pages** (`https://<username>.github.io/<repo-name>/`) using strictly relative paths (`./`) everywhere for zero-404 subpath hosting.
* **Storage:** IndexedDB (`BenchBuddyDB_v2` / object store `parts`, indexed on `binNumber`, `createdAt`, `updatedAt`, `category`, `verdict`, `statusTag`) + `localStorage` for API key, Gemini model preference, and sticky `benchbuddy_last_bin`.
* **AI Client (`vision.js`):** Direct browser `POST` to `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with 11-field structured JSON schema, plus live `GET /v1beta/models` discovery (`listAvailableModels`).
* **AI Export Engine (`export.js`):** Pure client-side generator for `my_parts_inventory_YYYY-MM-DD.md`, clipboard copy with mobile fallback, and UTF-8 BOM RFC-4180 `.csv` export.
* **Backup Engine (`backup.js`):** `JSZip` integration with built-in RFC-compliant pure-JavaScript ZIP fallback (`STORE` + `DecompressionStream` `DEFLATE`) for offline `.zip` export and merge/replace import.
* **Offline PWA (`sw.js` & `manifest.json`):** Relative-path standalone manifest, SVG + PNG/maskable icons, and `benchbuddy-cache-v2.0` Service Worker with immediate `skipWaiting()` + old-cache cleanup + `controllerchange` auto-reload, while strictly bypassing `generativelanguage.googleapis.com`.

---

## Repository File Tree

```text
Project_BenchBuddy/
├── index.html          # v2.0 semantic PWA shell, Tailwind config, SW auto-reload bootstrap
├── styles.css          # Modern Workbench Dark Mode, dual BIN ## • #0000 badges, 48px+ steppers
├── app.js              # Main UI controller, Bin Pills bar, inline stock controls & modals
├── db.js               # BenchBuddyDB_v2 IndexedDB CRUD, 0001–9999 sequential IDs, sticky bins, Factory Reset
├── export.js           # AI Project-Planner Markdown (my_parts_inventory.md), clipboard & CSV export
├── backup.js           # Portable v2 .zip photo+JSON vault export & merge/replace import
├── camera.js           # Dual-photo capture, 1600px Canvas JPEG compression & zoom lightbox
├── vision.js           # Gemini Vision 11-field REST client, gemini-3.5-flash-lite & live model discovery
├── manifest.json       # Installable BenchBuddy v2.0 PWA manifest (relative paths)
├── sw.js               # Offline Service Worker (benchbuddy-cache-v2.0, auto-purges v1 caches)
├── icons/
│   ├── icon.svg                # Scalable workbench chip SVG icon
│   ├── icon-192.png            # 192×192 PNG app icon
│   ├── icon-512.png            # 512×512 PNG app icon
│   └── icon-maskable-512.png   # 512×512 Android adaptive/maskable PNG icon
├── SETUP_GUIDE.md      # Click-by-click setup, v1->v2 upgrade, bin filing & AI project guide
└── README.md           # Project overview & architecture reference
```

---

## Quick Start

1. Follow **[SETUP_GUIDE.md](./SETUP_GUIDE.md)** to publish (or upgrade from v1) on **GitHub Pages** via browser drag-and-drop — remember to include **`export.js`** and the **`icons/`** folder.
2. Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) *(never commit it to GitHub)*.
3. Install BenchBuddy on your **Google Pixel 9 Pro** via Chrome (`⋮` -> **Add to Home screen** -> **Install**), paste your API key in **Settings**, tap **Test Connection**, and start filing parts into **`Bin 01` • `#0001`**!
4. Tap **`AI Export (.md)`** anytime to copy/download `my_parts_inventory.md` for Gemini project planning, or export a full **`.zip` Backup** for your Windows laptop or home mesh network drive.
