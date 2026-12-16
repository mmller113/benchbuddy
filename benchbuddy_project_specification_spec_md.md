# BenchBuddy — AI Electronics Workbench Triage & Inventory PWA

## 1. Project Purpose & User Context

**BenchBuddy** is a fast, zero-bloat, offline-capable Progressive Web App (PWA) built to help an electronics hobbyist identify, triage, label, and catalog 50–200+ mystery circuit boards, breakout modules, sensors, and microcontrollers accumulated from AliExpress, Amazon, and Temu.

The workflow is designed for **maximum momentum at the workbench**:

1. Pull out a mystery circuit board on the workbench.
2. Snap a macro photo of the **Front** (and optionally the **Back**), plus speak/type an optional clue from any bag sticker.
3. Let **Gemini Vision** read the IC markings and silkscreen text, explain in plain English what the board does, warn about `3.3V` vs. `5V` logic levels, suggest project ideas, and give an honest **`KEEP` / `MAYBE` / `TOSS`** obsolescence verdict.
4. Write the app's auto-generated, **Sharpie-bleed-safe 4-character code** (e.g., `K7M4`) in big letters onto the anti-static bag and toss it in a bin.
5. Export a portable `.zip` backup anytime to view/search the full visual catalog on a Windows laptop or archive on a home mesh network drive.

## 2. Core Architecture & Hosting Constraints

* **Target Hosting:** Static hosting via **GitHub Pages** (`https://<username>.github.io/<repo-name>/`).
* **Relative Paths Only (CRITICAL):** All asset links, manifest references, and Service Worker registrations **must use relative paths** (`./manifest.json`, `./sw.js`, `./app.js`) so the app runs flawlessly inside a GitHub Pages repository subfolder without 404 errors.
* **Zero Backend / 100% Client-Side Privacy:**
  * No external database servers, no user accounts, no cloud lock-in.
  * All inventory data and compressed board photos reside locally inside the browser's **IndexedDB**.
  * **API Key Security:** The user's Google Gemini API key is entered once in the app's **Settings** modal and stored strictly in the device's local `localStorage` (`benchbuddy_gemini_api_key`). **Never commit, log, or transmit the API key anywhere except directly to `generativelanguage.googleapis.com`.**
* **Cross-Device Portability:**
  * **Primary Scanner & Inventory Device:** Google Pixel 9 Pro running Android Chrome (installed to the Android Home Screen as a standalone PWA).
  * **Big-Screen Companion:** Windows Laptop browser opening the same GitHub Pages URL and loading an exported `.zip` backup file.

## 3. Sharpie-Bleed-Safe 4-Character ID Specification

Handwriting with a thick Sharpie marker on slick plastic anti-static bags causes ink bleed that makes similar characters indistinguishable.

* **Allowed Character Set (24 unambiguous characters):**
  * **Numbers (5):** `3`, `4`, `6`, `7`, `9`
  * **Capital Letters (19):** `A`, `C`, `D`, `E`, `F`, `G`, `H`, `J`, `K`, `M`, `N`, `P`, `Q`, `R`, `T`, `U`, `V`, `W`, `X`, `Y`
* **Explicitly Banned Characters:**
  * `0` and `O`
  * `1`, `I`, and `L`
  * `2` and `Z`
  * `5` and `S`
  * `8` and `B`
* **Format:** Exactly 4 characters, uppercase, non-sequential random generation (e.g., `K7M4`, `R3W9`, `H6PC`). Total keyspace: $24^4 = 331,776$ unique combinations.
* **Collision Check & Manual Override:**
  * Every newly generated ID must be checked against existing IDs in IndexedDB to guarantee 100% uniqueness.
  * Include a small **"Re-roll ID"** button and allow manual editing in case the user already wrote a valid 4-character code on a bag and wants to keep it.
* **Visual Prominence:** Display the Sharpie ID in extra-large, high-contrast bold monospace font (`3.5rem`+ on the triage result screen, `1.5rem`+ on list cards) inside a distinct pill/tag resembling a silver/white label with bold dark ink.

## 4. Data Schema (IndexedDB: `BenchBuddyDB`, Object Store: `parts`)

Each component record in IndexedDB must conform to this JSON structure:

```json
{
  "id": "K7M4",
  "createdAt": "2026-12-16T16:30:00.000Z",
  "updatedAt": "2026-12-16T16:30:00.000Z",
  "partName": "TP4056 1S LiPo Battery Charger & Protection Module",
  "mainChip": "TP4056 + DW01A + FS8205A",
  "category": "Power",
  "summary": "Charges a single-cell (3.7V) lithium battery via USB-C at up to 1A and protects the cell from over-discharge and short circuits.",
  "projectIdeas": "Ideal battery charging front-end for portable ESP32 gadgets, an E-ink luggage/bag tag, or wireless temp sensors.",
  "specsAndPinout": "Input: 5V USB-C (or IN+/IN- pads). Output: BAT+/BAT- to 3.7V LiPo; OUT+/OUT- to load (unregulated 3.0V-4.2V—add a 3.3V LDO regulator before powering 3.3V-only MCUs!).",
  "logicVoltageWarning": "Outputs raw LiPo voltage (up to 4.2V); pair with a 3.3V regulator for 3.3V microcontrollers.",
  "verdict": "KEEP",
  "verdictReason": "Modern USB-C version with onboard DW01 battery protection—staple power module for any battery-powered build.",
  "quantity": 1,
  "clueUsed": "Bag sticker says TP4056 Type-C",
  "personalNotes": "Check if small enough for E-ink bag tag enclosure.",
  "frontImageDataUrl": "data:image/jpeg;base64,...",
  "backImageDataUrl": "data:image/jpeg;base64,..."
}
```

### Allowed Categories (Dropdown Enum)

* `Microcontroller`
* `Sensor`
* `Power`
* `Display`
* `Wireless / RF`
* `Motor / Driver`
* `Audio`
* `Interface / Adapter`
* `Passive / Misc`

### Allowed Verdicts (Badge Enum)

* `KEEP` (Green badge — useful, modern, practical)
* `MAYBE` (Amber badge — niche, dated, or situational, keep 1–2 max)
* `TOSS` (Red badge — obsolete, superseded by cheap modern boards, flaky drivers, or not worth drawer space)

## 5. Image Capture & Client-Side Compression Pipeline

1. **Two Photo Slots on Scan Screen:**
   * **Slot 1: Front of Board (Required for AI Scan)** — Offers two clear actions: **Take Photo** (`<input type="file" accept="image/*" capture="environment">`) and **Choose from Gallery** (`<input type="file" accept="image/*">`).
   * **Slot 2: Back of Board (Optional)** — Same capture/gallery options for boards whose pinouts or model numbers are printed on the underside silkscreen.
2. **Smart Canvas Compression:**
   * Raw Pixel 9 Pro photos can exceed 6–12 MB each, which would bloat IndexedDB and `.zip` backups.
   * Immediately upon capture, draw the image onto an offscreen HTML5 `<canvas>`, scale proportionally so the longest side is at most **`1600px`** (high enough resolution for Gemini Vision to read tiny SMD resistor and IC laser markings cleanly), and export as JPEG at **`0.82` quality** (~150–300 KB per image).
   * Display crisp thumbnails with tap-to-zoom full-screen lightbox inspection (pinch/scroll zoom friendly so the user can inspect tiny pin labels on screen without a magnifying glass).

## 6. Gemini Vision API Integration

### Settings Configuration

* **API Key Input:** Password-masked input field with a "Show/Hide" toggle and a **"Test Connection"** button.
* **Model Selector:** Dropdown defaulting to `gemini-2.5-flash` (fast, multimodal, generous free tier in Google AI Studio), plus options for `gemini-2.5-pro` and a **"Custom Model Name"** text override so the user never gets locked out when newer Gemini models drop.

### Multimodal Prompt & Structured Output Request

Send a `POST` request to:
`https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`

Include:

1. System/Instruction text tailored to a seasoned, practical electronics engineer.
2. Inline base64 JPEG data for the Front image (and Back image if provided).
3. Optional user text from the **"Clue / Text on Bag"** input field.
4. `generationConfig` enforcing `responseMimeType: "application/json"`.

#### Exact AI System Instruction Prompt:

> You are an expert electronics workbench assistant helping an experienced maker identify mystery breakout boards, sensors, modules, and electronic components from photos.
>
> Carefully read all IC package laser markings, silkscreen model numbers, crystal frequencies, pin header labels, voltage regulators, and PCB layout features across the provided front (and optional back) images, taking into account any user-supplied bag clue.
>
> Return ONLY valid JSON matching this exact structure:
>
> * `partName`: Concise, recognizable common name of the module/board.
> * `mainChip`: Primary IC(s) or active component markings visible or standard on this board (or "Unknown / Discrete" if none).
> * `category`: Must be exactly one of: `Microcontroller`, `Sensor`, `Power`, `Display`, `Wireless / RF`, `Motor / Driver`, `Audio`, `Interface / Adapter`, `Passive / Misc`.
> * `summary`: 1–2 plain-English sentences explaining clearly what this board does without marketing fluff.
> * `projectIdeas`: 1–2 concrete, practical maker project uses (e.g., battery sensors, ESP32/Arduino gadgets, E-ink displays, home automation).
> * `specsAndPinout`: Concise summary of supply voltage, communication bus (I2C, SPI, UART, GPIO, Analog), and key pin meanings visible on the board.
> * `logicVoltageWarning`: Explicit safety note about 3.3V vs 5V power and logic compatibility (e.g., "Safe for 3.3V ESP32" or "WARNING: 5V logic output—use level shifter with 3.3V MCUs").
> * `verdict`: Must be exactly `KEEP`, `MAYBE`, or `TOSS`. Be candid and practical! Flag crusty 12-year-old obsolete modules (like flaky early Bluetooth 2.0 boards, counterfeit Prolific USB-serial chips with broken Windows 11 drivers, or ancient Wi-Fi modules completely outclassed by a $3 ESP32) as `TOSS` or `MAYBE`.
> * `verdictReason`: Direct 1-sentence justification for the KEEP, MAYBE, or TOSS rating.

## 7. User Interface & Screen Flow

Use a clean, tactile **"Modern Workbench Dark Mode"** palette (slate/charcoal background `#0f172a`, crisp card surfaces `#1e293b`, high-legibility off-white text `#f8fafc`, amber/cyan accents resembling oscilloscope and multimeter readouts, and large `48px+` touch targets).

### Screen 1: Inventory Home (Default View)

* **Top Header:** App title (**BenchBuddy**), total parts badge, **Help / Setup (`?`)** button, **Backup/Restore** button, and **Settings (Gear)** button (shows a subtle pulsing amber dot if no Gemini API key is saved yet).
* **Instant Search & Filter Bar:**
  * Single fast search input prominently tuned to match **4-character Sharpie IDs first** (e.g., typing `K7` immediately surfaces `K7M4`), while also full-text searching `partName`, `mainChip`, `specsAndPinout`, `projectIdeas`, and `personalNotes`.
  * Horizontal scrollable filter chips:
    * Verdict filters: `All`, `KEEP`, `MAYBE`, `TOSS`
    * Category dropdown or pills (`Power`, `Sensor`, `Microcontroller`, etc.)
* **Inventory Card Grid:**
  * Responsive layout: 1 column on mobile phone portrait, 2–3 columns on Windows laptop screen.
  * Each card displays: Thumbnail image, **Giant Sharpie ID Badge** (`K7M4`), Verdict Badge (`KEEP`/`MAYBE`/`TOSS`), Part Name, Main Chip, Category pill, and Quantity (`x2`).
* **Primary Floating Action Button (FAB):** Large, unmistakable **`+ Scan Board`** button anchored comfortably at the bottom right (plus a secondary "Manual Entry" option if offline).

### Screen 2: Scan & AI Triage Modal / View

1. **Step A — Capture Inputs:**
   * Large **Front Photo** capture card + **Back Photo (Optional)** capture card with instant compressed preview and "Retake / Clear" button.
   * **"Clue / Text on Bag (Optional)"** text box (`placeholder="e.g., Sticker says GY-BME280 or 3.3V I2C..."`) positioned neatly so mobile keyboard voice-to-text microphone works effortlessly.
   * Large **`Analyze with Gemini`** button (shows clear loading spinner + status `"Reading chip markings & pinouts..."`).
2. **Step B — Review, Label & Save (Editable Part Card):**
   * **Banner at Top:** Displays the newly generated **4-character Sharpie ID** in huge `3.5rem+` bold monospace font with a prompt: *"Write this code on the bag with a Sharpie:"* alongside a `[Re-roll]` button and editable toggle.
   * **Verdict Callout Banner:** Color-coded `KEEP` / `MAYBE` / `TOSS` selector + editable 1-sentence reason (if the user actually throws the board in the trash right then, include a handy **"Tossed It — Discard & Scan Next"** button so they don't clutter their database with trashed junk unless they want to!).
   * **All Editable Form Fields:**
     * Part Name
     * Main Chip / IC
     * Category (Dropdown)
     * Quantity (`-` / `+` stepper buttons, default `1`)
     * Plain-English Summary
     * Project Ideas
     * Key Specs, Pinout & 3.3V/5V Warning
     * Personal Notes (e.g., *"Save for E-ink Bag Tag"*)
   * **Bottom Sticky Action Bar:** **`Save & Done`** and **`Save & Scan Next`** (crucial for tearing through 60 bags back-to-back without extra taps!).

### Screen 3: Part Detail & Full-Screen Photo Inspector

* Tapping any saved card opens a clean detail reader view showing all specs, voltage warnings, notes, and tappable Front/Back photos that open in a zoomable full-screen viewer.
* Quick actions: **Edit**, **Adjust Quantity (`-`/`+`)**, and **Delete** (with confirmation).

### Screen 4: Portable `.zip` Backup & Restore Modal

* **Export Backup (`.zip`):**
  * Bundles `inventory.json` alongside an `/images/` folder containing crisp `{ID}_front.jpg` and `{ID}_back.jpg` files.
  * Filename auto-stamped with date and count: `BenchBuddy_Backup_YYYY-MM-DD_62parts.zip`.
  * Triggers standard browser file download/share sheet so the user can save it to Downloads, Google Drive, laptop, or home network hard drive.
* **Import Backup (`.zip`):**
  * Accepts a previously exported `BenchBuddy_Backup_*.zip` file.
  * Lets the user choose between:
    1. **Merge / Update** (adds new Sharpie IDs and updates matching ones without wiping newer phone scans).
    2. **Replace Entire Inventory** (clean mirror restore—ideal when opening the latest phone backup on the Windows laptop).

## 8. Error Handling & Edge Cases

* **Missing or Invalid API Key:** Provide a friendly prompt with a direct button opening Settings and a short 3-bullet guide explaining how to grab a free API key from `aistudio.google.com`.
* **Blurry Photo / Unreadable Chip:** If Gemini isn't sure, instruct it via prompt to state its best educated guess clearly in `summary` (e.g., *"Likely a generic buck converter; chip markings blurred—verify regulator IC marking"*) rather than failing or hallucinating certainty.
* **Storage Quota Visibility:** Show approximate local storage usage and total saved parts count inside the Backup/Settings view.

## 9. Mandatory Post-Build User Setup Guide (`SETUP_GUIDE.md` + In-App Help Modal)

Upon completing the codebase, produce a thorough, zero-jargon, click-by-click **`SETUP_GUIDE.md`** file (and mirror a concise version inside the app's `?` Help modal) written specifically for a user on a **Windows Laptop** and a **Google Pixel 9 Pro (Android)** with zero assumed modern Git/CLI experience:

1. **Part 1 — Putting BenchBuddy onto GitHub Pages (No Command-Line Required):**
   * Exact step-by-step clicks on `github.com` to create a new repository, upload all generated files via drag-and-drop in the web browser (or via GitHub Desktop if preferred), and turn on **Settings -> Pages -> Deploy from a branch (`main` / `/ (root)`)**.
   * How to find and verify the live `https://<username>.github.io/<repo-name>/` link once GitHub finishes publishing (typically 60 seconds).
2. **Part 2 — Getting a Free Gemini API Key:**
   * Exact clicks at `https://aistudio.google.com/apikey` to generate an API key and safely copy it without ever pasting it into GitHub.
3. **Part 3 — Installing BenchBuddy on the Google Pixel 9 Pro:**
   * Opening the GitHub Pages URL in **Google Chrome** on the Pixel 9 Pro.
   * Tapping the **three-dot menu (`⋮`)** in the top-right corner of Chrome -> tapping **"Add to Home screen"** -> choosing **"Install"** (so it acts like a true full-screen Android app with its own home screen icon and offline caching, rather than just a bookmark).
   * Opening the newly installed BenchBuddy icon, tapping the **Gear (Settings)** icon, pasting the Gemini API key, and tapping **Test Connection**.
   * Tips for taking razor-sharp macro circuit board photos on the **Pixel 9 Pro** (letting the Pixel's automatic Macro Focus yellow flower icon lock onto tiny IC markings from ~2–3 inches away under bench lighting).
4. **Part 4 — Backing Up & Viewing on Windows Laptop / Home Mesh Hard Drive:**
   * How to tap **Export Backup (`.zip`)** on the Pixel 9 Pro, transfer or save the `.zip` file to the Windows laptop or home mesh network USB hard drive, and open the exact same GitHub Pages URL on the Windows laptop to **Import** and browse the entire workbench catalog on a large monitor.

## 10. Deliverables Checklist for Repository

1. `index.html` — Clean semantic app shell with responsive mobile viewport meta tags and PWA links.
2. `styles.css` — Custom workbench dark theme enhancements, giant Sharpie badge styling, and print/zoom utilities.
3. `db.js` — Promise-based IndexedDB CRUD layer + Sharpie-safe ID generator.
4. `camera.js` — Dual-photo file/camera handler, Canvas resizer/compressor, and zoom lightbox.
5. `vision.js` — Gemini Vision REST client with structured JSON parsing and graceful error recovery.
6. `backup.js` — `JSZip` integration for clean `.zip` export and merge/replace import.
7. `app.js` — Main UI controller, live search/filter engine, Help modal, and `"Save & Scan Next"` rapid-triage workflow.
8. `manifest.json` & `sw.js` — Offline caching Service Worker + installable Android/Desktop PWA manifest using relative paths (`./`).
9. `SETUP_GUIDE.md` & `README.md` — Complete, plain-English click-by-click walkthrough for GitHub Pages deployment, Google AI Studio API key creation, **Google Pixel 9 Pro** PWA installation + macro camera tips, and `.zip` backup transfers.