# BenchBuddy — AI Electronics Workbench Triage & Inventory PWA

**BenchBuddy** is a fast, zero-bloat, offline-capable Progressive Web App (PWA) built to identify, triage, label, and catalog mystery circuit boards, breakout modules, sensors, and microcontrollers straight from your electronics workbench.

> **New here? Start with the click-by-click [SETUP_GUIDE.md](./SETUP_GUIDE.md)** — written specifically for a **Windows Laptop** and **Google Pixel 9 Pro** with zero command-line or Git knowledge required.

---

## Key Features

* **AI Vision Triage (Gemini Vision):** Snap a macro photo of the **Front** (and optional **Back**) of any mystery board plus an optional voice-dictated bag sticker clue. Gemini reads IC laser markings, silkscreen model numbers, and pin headers to return:
  * Plain-English summary & recognizable part name
  * Main chip / IC identification & category
  * Practical maker project ideas
  * Key specs, bus & pinout summary
  * Explicit **3.3V vs. 5V logic level warning**
  * Honest **`KEEP`** / **`MAYBE`** / **`TOSS`** obsolescence verdict with reasoning
* **Sharpie-Bleed-Safe 4-Character Bag IDs:** Automatically generates collision-free 4-character uppercase codes (e.g., `K7M4`) using a 25-character unambiguous alphabet—displayed in giant high-contrast monospace labels for writing directly on anti-static bags with a thick Sharpie.
* **Rapid Workbench Momentum:** One-handed mobile dark mode (`48px+` touch targets), **`Save & Scan Next`** rapid-triage flow, **`Tossed It — Discard & Scan Next`** quick-discard button, and offline **Manual Entry**.
* **Client-Side Image Compression & Zoom Lightbox:** Automatically resizes Pixel 9 Pro photos on-device to `1600px` max edge (`0.82` JPEG quality, ~150–300 KB) and includes a full-screen pinch/wheel zoom photo inspector for reading tiny SMD pin labels without a magnifying glass.
* **100% Client-Side Privacy & Offline Support:** Zero backend servers and zero accounts. All parts and photos live locally in IndexedDB (`BenchBuddyDB`), your Gemini API key stays strictly in local browser `localStorage` (`benchbuddy_gemini_api_key`), and a Service Worker caches the app shell for offline use.
* **Portable `.zip` Backups:** Export a date-stamped archive (`BenchBuddy_Backup_YYYY-MM-DD_Nparts.zip`) containing clean `inventory.json` plus an `images/` folder (`{ID}_front.jpg`, `{ID}_back.jpg`), and import with either **Merge / Update** or **Replace Entire Inventory** on your Windows laptop or home mesh network drive.

---

## Architecture

* **Hosting:** 100% static files designed for **GitHub Pages** (`https://<username>.github.io/<repo-name>/`) using strictly relative paths (`./`) everywhere so subpath hosting works cleanly without 404s.
* **Storage:** Browser IndexedDB (`BenchBuddyDB` / object store `parts`) for structured records and compressed JPEG data URLs; `localStorage` for API key and Gemini model preferences.
* **AI Client:** Direct browser `POST` calls to `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with structured JSON output (`gemini-3.5-flash-lite` default, `gemini-3.8-flash`, `gemini-3-flash-preview`, live **"Load Models for My Key"** discovery via `GET /v1beta/models`, or custom model override).
* **Offline PWA:** Relative-path `manifest.json`, SVG + PNG icons (including maskable Android icon), and `sw.js` Service Worker caching core assets while never caching Gemini API traffic.
* **Backup Engine:** Uses `JSZip` with a built-in pure-JavaScript ZIP fallback (`STORE` mode) for resilient offline export and import.

---

## Repository File Tree

```text
Project_BenchBuddy/
├── index.html          # Semantic PWA shell, viewport meta, Tailwind config, SW registration
├── styles.css          # Modern Workbench Dark Mode theme, giant Sharpie badges, responsive layout
├── app.js              # Main UI controller, Sharpie-first search/filter, rapid-triage & modals
├── db.js               # IndexedDB CRUD layer (BenchBuddyDB) & Sharpie-safe ID generator
├── camera.js           # Dual-photo capture, 1600px Canvas JPEG compression & zoom lightbox
├── vision.js           # Gemini Vision REST client, live model discovery & structured JSON parsing
├── backup.js           # Portable .zip export & merge/replace import (JSZip + pure-JS fallback)
├── manifest.json       # Installable Android/Desktop PWA manifest (relative paths)
├── sw.js               # Offline-capable Service Worker (relative paths, bypasses Gemini API)
├── icons/
│   ├── icon.svg                # Scalable workbench chip SVG icon
│   ├── icon-192.png            # 192×192 PNG app icon
│   ├── icon-512.png            # 512×512 PNG app icon
│   └── icon-maskable-512.png   # 512×512 Android adaptive/maskable PNG icon
├── SETUP_GUIDE.md      # Zero-jargon click-by-click setup for GitHub Pages, Pixel 9 Pro & Windows
└── README.md           # Project overview & reference
```

---

## Sharpie-Safe 4-Character ID Alphabet

To prevent ink-bleed confusion on slick anti-static bags, BenchBuddy generates random 4-character IDs from a strict **25-character alphabet** ($25^4 = 390,625$ unique combinations):

* **Allowed (25):** `3 4 6 7 9 A C D E F G H J K M N P Q R T U V W X Y`
* **Banned (11):** `0`, `O`, `1`, `I`, `L`, `2`, `Z`, `5`, `S`, `8`, `B`

---

## Quick Start

1. Follow **[SETUP_GUIDE.md](./SETUP_GUIDE.md)** to drag-and-drop this repository onto **GitHub Pages** (no CLI needed).
2. Create a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) *(never commit it to GitHub)*.
3. Open your GitHub Pages URL in **Google Chrome** on your **Google Pixel 9 Pro**, tap **`⋮` -> Add to Home screen -> Install**, paste your API key in **Settings**, and start scanning!
4. Export `.zip` backups anytime to archive on a home mesh drive or load in Chrome/Edge on your **Windows laptop**.
