# BenchBuddy v2.0 Setup & User Guide

Welcome to **BenchBuddy v2.0** — your fast, private, offline-capable electronics workbench triage app, physical bin organizer, and AI project-planning companion.

This guide is written step-by-step for a **Windows Laptop** and a **Google Pixel 9 Pro (Android)** with **zero command-line or Git experience required**. Everything is done with normal mouse clicks and phone taps.

---

## Quick Overview: How Your Data Stays Private

* **GitHub Pages** only hosts the empty app files (HTML, CSS, JavaScript, and icons). None of your photos, inventory, or API keys are ever uploaded to GitHub.
* **Your Gemini API Key** is entered inside BenchBuddy's Settings screen and saved **only on your device** (in browser `localStorage`). It is sent strictly to Google's Gemini API when you analyze a board or load available models.
* **Your Inventory & Board Photos** live **only on your device** (in browser IndexedDB `BenchBuddyDB_v2`) and move between devices via portable `.zip` backups or lightweight `my_parts_inventory.md` project lists that you control.

---

## Part 1 — Putting BenchBuddy v2.0 onto GitHub Pages (No Command-Line Required)

Choose **Option A** if you are setting up BenchBuddy for the first time, or **Option B** if you already have BenchBuddy v1 on GitHub Pages and are upgrading to **v2.0**.

### Option A: First-Time Setup on GitHub Pages
1. Open **Google Chrome** or **Microsoft Edge** on your Windows laptop and go to [https://github.com](https://github.com) (sign in or create a free account).
2. Click the **`+`** icon in the top-right corner -> **New repository**.
3. Under **Repository name**, type `benchbuddy` (lowercase, no spaces), leave it set to **Public** *(required for free GitHub Pages — remember, your private data and API key are never uploaded here)*, leave the checkboxes unchecked, and click **Create repository**.
4. On the next screen, click the blue **`uploading an existing file`** link.
5. Open the BenchBuddy folder on your Windows laptop in **File Explorer** and select **ALL files AND the `icons` folder**:
   * `index.html`
   * `styles.css`
   * `app.js`
   * `db.js`
   * `export.js` *(powers AI Project-Planner `.md` / `.csv` exports)*
   * `backup.js`
   * `camera.js`
   * `vision.js`
   * `manifest.json`
   * `sw.js`
   * `README.md`
   * `SETUP_GUIDE.md`
   * **`icons` folder** *(contains `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`)*
6. **Drag and drop** all of those files and the `icons` folder onto the big upload box on GitHub. Wait until every file (including `export.js` and the 4 files inside `icons/`) appears in the list, then click the green **Commit changes** button.
7. Click the **Settings** tab (top bar of your repo) -> **Pages** (left sidebar).
8. Under **Build and deployment**, set **Source** to **Deploy from a branch**, set **Branch** to **`main`** and **`/ (root)`**, and click **Save**.
9. Wait about **60 seconds**, refresh the **Pages** tab, and click your live link:
   **`https://<your-username>.github.io/benchbuddy/`**

---

### Option B: Upgrading an Existing BenchBuddy v1 GitHub Pages Site to v2.0
Already have BenchBuddy v1 running on GitHub Pages? Upgrading to v2.0 takes under two minutes:

1. Open your existing `benchbuddy` repository on [https://github.com](https://github.com) in Chrome or Edge on your Windows laptop.
2. Above the file list on the right side, click **Add file** -> **Upload files**.
3. Open your BenchBuddy v2.0 folder in Windows **File Explorer**, select all updated files — **making sure to include the brand-new `export.js` file** alongside `index.html`, `styles.css`, `app.js`, `db.js`, `backup.js`, `vision.js`, `manifest.json`, `sw.js`, `SETUP_GUIDE.md`, and `README.md` (and `camera.js` if desired) — and **drag and drop** them onto GitHub's upload box.
   *(GitHub automatically replaces older files with matching names and adds `export.js`.)*
4. Scroll down, type an optional note like `Upgrade to BenchBuddy v2.0`, and click the green **Commit changes** button.
5. Wait about **60 seconds** for GitHub Pages to finish publishing. *(Optional: click the **Actions** tab to watch `pages build and deployment` turn into a green checkmark.)*
6. Open **BenchBuddy** on your **Google Pixel 9 Pro** (while online):
   * BenchBuddy v2.0's updated Service Worker (`benchbuddy-cache-v2.0`) automatically clears old v1 cache and reloads the app into **v2.0**!
   * Confirm you see the **`v2.0`** badge next to **BenchBuddy** in the top header and the **`AI Export (.md)`** icon.
   * *Still seeing the old v1 header?* Swipe BenchBuddy closed from Android's recent apps switcher and reopen it once (or open your GitHub Pages URL in Chrome and pull down to refresh).
7. **Fresh `#0001` Numbering:** BenchBuddy v2.0 starts with a clean database (`BenchBuddyDB_v2`) so sequential part numbering starts cleanly at **`Bin 01 • #0001`** (your saved Gemini API key stays intact!). If you ever want to wipe test scans later and restart at `#0001`, open **Settings (Gear)** -> scroll to **Danger Zone** -> tap **Factory Reset / Wipe All Local Inventory** *(leave "Keep my Gemini API key" checked so you don't have to re-paste your key)*.

---

## Part 2 — Getting a Free Gemini API Key

BenchBuddy uses Google's **Gemini Vision** AI to read tiny IC laser markings, identify bus interfaces (`I2C`, `SPI`, `UART`), flag `3.3V` vs. `5V` logic warnings, and give candid `KEEP` / `MAYBE` / `TOSS` verdicts.

1. Go to [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) in your browser (on Windows, or directly in Chrome on your Pixel 9 Pro for easy copy-pasting) and sign in with your Google account.
2. Click **Create API key** (choose the default project or **Create API key in new project** if prompted).
3. Click **Copy** next to your new key (starts with `AIza...`).

> **CRITICAL SECURITY RULE:** **Never** paste your Gemini API key into any file on GitHub! Because GitHub Pages repositories are public, anything committed to GitHub is visible to everyone. Paste your key **only inside BenchBuddy's Settings screen**, where it stays locked strictly in your device's local browser storage (`localStorage`).

---

## Part 3 — Installing BenchBuddy v2.0 on Your Google Pixel 9 Pro

### Step 1: Install as a True Full-Screen Android App
1. Open **Google Chrome** on your **Google Pixel 9 Pro** and go to your live GitHub Pages URL (`https://<your-username>.github.io/benchbuddy/`).
2. Tap the **three-dot menu (`⋮`)** in the top-right corner of Chrome.
3. Tap **"Add to Home screen"** -> tap **"Install"** *(choose **Install**, not "Create shortcut", so it installs as a true standalone full-screen app with offline caching)*.
4. Open the **BenchBuddy** chip icon from your Pixel 9 Pro Home Screen.

### Step 2: Enter Your API Key & Test Connection
1. Tap the **Gear (Settings)** icon in the top-right header *(a pulsing amber dot shows whenever no API key is saved yet)*.
2. Paste your Gemini API key into **Google Gemini API Key** *(tap Show/Hide to confirm there are no stray spaces)*.
3. Leave **Gemini Vision Model** on **`gemini-3.5-flash-lite`** (fast, multimodal, and generous free tier) — or tap **"Load Models for My Key"** right below the dropdown to fetch a live list of every active Gemini model enabled for your API key!
4. Tap **Test Connection** — a green confirmation message verifies the connection and automatically saves your key and model.

### Step 3: Google Pixel 9 Pro Macro Focus Photography Tips
* **Hold ~2–3 Inches (5–8 cm) Away:** Watch the bottom-left corner of the Pixel Camera viewfinder for the **yellow flower (Macro Focus)** icon to appear — that confirms the Pixel 9 Pro has switched to its macro lens.
* **Bright Bench Lighting + Slight Angle:** Place the board under a bright bench lamp and tilt the board or phone **15–20 degrees** so overhead LEDs don't create mirror glare across glossy black IC epoxy packages.
* **Rest Your Wrists & Tap the Main Chip:** Steady your hands on the bench, tap directly on the main IC chip on screen to lock sharp focus, pause half a second, and snap.
* **Shoot BOTH Front & Back:** Always take a **Front** photo, and take a **Back** photo whenever pinout labels (`VCC`, `GND`, `SDA`, `SCL`), `3.3V`/`5V` jumpers, or silkscreen model numbers are printed on the underside.
* **Voice-Dictate Bag Stickers:** Tap **"Clue / Text on Bag (Optional)"** and tap the Pixel keyboard microphone icon to read faded AliExpress/Temu sticker text aloud.

---

## Part 4 — The Physical Bin + Sequential Numeric Bag Workflow

BenchBuddy v2.0 replaces random codes with a super-fast **physical library filing system** using **4-digit sequential Part Numbers (`#0001`–`#9999`)** and **2-digit Sticky Bins (`Bin 01`–`Bin 99`)**:

### The Golden Rule: Write ONLY `#0001` on the Bag (Never the Bin #!)
When Gemini finishes analyzing a board, BenchBuddy displays a giant monospace code like **`#0014`** at the top of the review screen:
* Grab a Sharpie and write **ONLY `0014`** (big and bold) on the anti-static bag.
* **Do NOT write the bin number on the bag!** Why? Later, if `Bin 01` gets too full or you decide to move all your sensors into `Bin 04`, you simply lift bag `#0014` into `Bin 04` and update its bin number in BenchBuddy — zero crossing out Sharpie ink on plastic bags!

### How Sticky Bins & Upward Numbering Keep You Moving Fast
* **Sticky Bin Memory (`Bin 01`–`Bin 99`):** Loading a stack of 20 boards into `Bin 02`? Tap **`[ + ]`** on the Bin stepper once to select `02`. BenchBuddy remembers `Bin 02` automatically for every new scan until you step to `Bin 03`.
* **Always Drops Cleanly at the Back (`Highest + 1`):** BenchBuddy always assigns `Highest Existing Part # + 1` (`#0001`, `#0002`, `#0003`...) and **never backfills deleted gaps**. If you later throw away `#0004` while `#0018` is at the back of your bin, your next scan is still `#0019` — so every new bag drops straight behind the last one in neat numerical order!
* **Rapid-Fire Triage Buttons:**
  * Tap **`Save & Scan Next`** to save `#0014`, keep your current sticky Bin selected, and jump straight to the camera for `#0015`.
  * If Gemini flags an obsolete crusty board as **`TOSS`** and you drop it right in the trash, tap **`Tossed It — Discard & Scan Next`** — BenchBuddy skips saving the junk and keeps `#0014` unused for the next good board!

### Finding & Pulling a Part in 2 Seconds
1. On the Home screen, tap any **Bin Pill** (like **`Bin 02 (9)`**) right below the search bar — BenchBuddy filters to that bin and **automatically sorts cards in exact `#0001 -> #9999` physical bag order**!
2. You can also search instantly by Part # (`14` or `0014`), Bin (`bin 2` or `b02`), chip (`BME280`), voltage (`3.3V`), or bus (`I2C`).
3. When you pull a board out of a bag for a build, tap the inline **`[ - ] Qty [ + ]`** stepper right on the card (or toggle **`Available`** -> **`Reserved / In Project`**) — changes save immediately! When `Qty` hits `0`, BenchBuddy automatically marks it **`Out of Stock (0)`** so AI exports won't recommend parts you're out of.

---

## Part 5 — Planning Projects with Gemini Using `my_parts_inventory.md`

BenchBuddy v2.0 generates a lightweight, token-efficient Markdown catalog (`my_parts_inventory.md`) formatted specifically for AI assistants (Gemini, Claude, ChatGPT, or Antigravity). It includes built-in instructions telling the AI to check your live stock first, cite exact **`Bin ## • #0000`** locations, cross-check `3.3V` vs. `5V` electrical safety, and list any missing parts you still need to order.

### Option A: 1-Tap Copy on Your Google Pixel 9 Pro
1. Tap the **`AI Export (.md)`** button in BenchBuddy's top header.
2. Leave **"Include TOSS / Out-of-Stock items"** unchecked *(so the AI only plans with useful parts you actually have in stock)*.
3. Tap **`Copy Inventory for AI Chat`**.
4. Open the **Gemini** app (or ChatGPT/Claude), tap **Paste**, type your project idea at the bottom, and hit send!

### Option B: Download `.md` File on Your Windows Laptop (or Pixel)
1. Click **`AI Export (.md)`** in BenchBuddy's top header.
2. Click **`Download my_parts_inventory.md`** to save `my_parts_inventory_YYYY-MM-DD.md` *(you can also click **`Download .CSV (Excel)`** anytime to open your full catalog in Microsoft Excel or Google Sheets)*.
3. Open Gemini (or Claude / ChatGPT / Antigravity) on your Windows laptop and **attach/upload** `my_parts_inventory_YYYY-MM-DD.md`.

### Ready-to-Paste Sample Prompts to Ask Gemini
Try pasting any of these right along with your BenchBuddy inventory:

> **Prompt 1 — Solar Battery Weather Display:**
> *"Look through my BenchBuddy inventory file. I want to build a solar-assisted, battery-powered indoor/outdoor weather display. Which exact parts from my bins (please cite `Bin ##` and `Part #0000`) can I pull right now, how should they wire together safely considering `3.3V` vs. `5V` logic levels and I2C/SPI pins, and what missing parts (batteries, solar panel, resistors, enclosure) do I still need to order?"*

> **Prompt 2 — Portable E-Ink Luggage / Desk Tag:**
> *"Using my BenchBuddy inventory, can I build a rechargeable E-ink desk or luggage tag? Tell me which exact `Bin ## • #0000` microcontroller, battery charger, voltage regulator, and display I should grab, flag any voltage-level gotchas, and list anything missing."*

> **Prompt 3 — Zero-Shopping Weekend Build Ideas:**
> *"Look ONLY at the `Available` (`Qty > 0`) components in my BenchBuddy inventory and suggest 3 fun, practical weekend electronics projects I can build 100% from parts I already have in my bins right now — with exact `Bin ## • #0000` pull lists and pin-to-pin wiring summaries."*

---

## Part 6 — Full `.zip` Photo Backups & Windows Laptop Viewing

While `my_parts_inventory.md` is lightweight text for AI chats, a **`.zip` Full Vault Backup** saves **everything** — all v2 metadata (`binNumber`, `interfaceBus`, `operatingVoltage`, `statusTag`, `quantity`, notes) PLUS crisp `.jpg` Front and Back photos (`images/0014_front.jpg`, `images/0014_back.jpg`).

### Step 1: Export a `.zip` Backup from Your Pixel 9 Pro
1. Tap the **Backup / Restore** button in BenchBuddy's top header.
2. Tap **Export Backup (`.zip`)**.
3. BenchBuddy creates a date-stamped archive in your Pixel's **Downloads** folder:
   `BenchBuddy_v2_Backup_YYYY-MM-DD_XXparts.zip`

### Step 2: Copy to Your Windows Laptop or Home Mesh Network Drive
* **Quick Share (Wireless):** Open Pixel **Files** -> **Downloads** -> long-press the `.zip` -> **Share** -> **Quick Share** -> pick your Windows laptop.
* **USB-C Cable:** Plug into Windows -> tap Pixel USB notification -> **File Transfer** -> copy from `This PC -> Pixel 9 Pro -> Internal shared storage -> Download`.
* **Google Drive:** Share the `.zip` to Google Drive, then download on Windows.
* **Home Mesh Network USB Hard Drive:** Copy the `.zip` onto your router's network drive (e.g., `\\<router-ip>\Backup\BenchBuddy\`) for long-term archiving. *(You can also unzip it in Windows Explorer anytime to view raw `.jpg` photos and `inventory.json`.)*

### Step 3: Open & Browse on Your Windows Laptop
1. Open **Google Chrome** or **Microsoft Edge** on Windows and open your exact same GitHub Pages URL (`https://<your-username>.github.io/benchbuddy/`). *(You don't need to enter an API key on Windows unless you want to run AI scans there.)*
2. Click **Backup / Restore** -> **Choose `.zip` Backup File** -> select your `BenchBuddy_v2_Backup_*.zip`.
3. Choose an import mode:
   * **Replace Entire Inventory** *(Recommended for a clean Windows laptop mirror)*: Replaces the laptop's previous snapshot with an exact 1-to-1 mirror of your Pixel 9 Pro catalog.
   * **Merge / Update**: Keeps existing parts on the device, adds new Part `#`s from the backup, and updates matching Part `#`s.

---

## Part 7 — Troubleshooting & FAQ

### Does BenchBuddy work offline?
**Yes!** Once installed or opened once, browsing your bins, searching, zooming photos, adjusting quantities/statuses, **Manual Add**, **`AI Export (.md)`** / `.csv`, and **`.zip` Backup/Restore** all work **100% offline**. Only **Analyze with Gemini**, **Load Models for My Key**, and **Test Connection** need an internet connection.

### What if Google releases a newer Gemini model or retires an older one (HTTP 404)?
You never need to edit code or re-upload to GitHub!
1. Tap **Settings (Gear)**.
2. Tap **"Load Models for My Key"** right beneath the **Gemini Vision Model** dropdown. BenchBuddy queries Google AI Studio live and populates **"Active Models for Your Key"** with every working model available to your key!
3. Pick **`gemini-3.5-flash-lite`** (or any active model from the list, or **Custom Model Override...**) and tap **Test Connection**.

### What if a photo is blurry or chip markings are faded?
Gemini will clearly state its best educated guess in the summary instead of crashing. To get a sharper read: pull back to **2–3 inches** until the Pixel's **yellow flower Macro Focus** icon locks, tilt slightly to eliminate lamp glare, add a **Back** photo, or voice-dictate any bag sticker text into **Clue / Text on Bag**.

### Why am I seeing "Invalid API Key" or "Quota Exceeded"?
* **Invalid API Key:** Open **Settings**, tap **Show/Hide** to check for stray spaces, and re-paste cleanly from `https://aistudio.google.com/apikey`.
* **Quota / Rate Limit Exceeded:** Google AI Studio's free tier has per-minute and daily limits. Wait 60 seconds and retry, or ensure **`gemini-3.5-flash-lite`** is selected for the fastest speed and most generous free-tier allowance.

### How do I wipe test scans and start fresh at `Bin 01 • #0001`?
Open **Settings (Gear)** -> scroll down to **Danger Zone** -> tap **Factory Reset / Wipe All Local Inventory** -> leave **"Keep my Gemini API key"** checked (if desired) -> confirm **Yes, Wipe Everything & Reset to #0001**.
