# BenchBuddy Setup & User Guide

Welcome to **BenchBuddy** — your fast, private, offline-capable electronics workbench inventory and AI triage app.

This guide is written step-by-step for a **Windows Laptop** and a **Google Pixel 9 Pro (Android)** with **zero command-line or Git experience required**. Everything is done with normal mouse clicks and phone taps.

---

## Quick Overview: How Your Data Stays Private

Before you begin, here is how BenchBuddy works:

* **GitHub Pages** only hosts the empty app code (HTML, CSS, JavaScript, and icons). None of your photos, inventory, or API keys are ever uploaded to GitHub.
* **Your Gemini API Key** is entered inside the app's Settings screen and saved **only on your device** (inside browser `localStorage`). It is sent strictly to Google's Gemini API when you scan a board.
* **Your Inventory & Board Photos** live **only on your device** (inside browser IndexedDB storage) and move between devices via portable `.zip` backup files that you control.

---

## Part 1 — Putting BenchBuddy onto GitHub Pages (No Command-Line Required)

Hosting BenchBuddy on **GitHub Pages** is 100% free and gives you a permanent HTTPS web address (`https://<your-username>.github.io/<repo-name>/`) that Android Chrome requires for installing BenchBuddy as a real app.

### Step 1: Sign In to GitHub on Your Windows Laptop
1. Open **Google Chrome** or **Microsoft Edge** on your Windows laptop.
2. Go to [https://github.com](https://github.com).
3. Sign in to your account (or click **Sign up** to create a free account).

### Step 2: Create a New Repository
1. In the top-right corner of GitHub, click the **`+`** icon and select **New repository**.
2. Under **Repository name**, type `benchbuddy` (all lowercase, no spaces).
3. Leave the repository set to **Public** *(free GitHub Pages requires a public repository — remember, your personal data and API key are never uploaded here)*.
4. Leave the checkboxes ("Add a README file", ".gitignore", "license") **unchecked**.
5. Click the green **Create repository** button at the bottom.

### Step 3: Upload All BenchBuddy Files (Drag & Drop)
1. On the next page ("Quick setup"), look for the sentence:
   *`Get started by creating a new file or uploading an existing file.`*
   Click the blue **`uploading an existing file`** link.
2. Open the BenchBuddy folder on your Windows laptop in **File Explorer**.
3. Select **every file AND the `icons` folder** inside the BenchBuddy folder:
   * `index.html`
   * `styles.css`
   * `app.js`
   * `db.js`
   * `backup.js`
   * `camera.js`
   * `vision.js`
   * `manifest.json`
   * `sw.js`
   * `README.md`
   * `SETUP_GUIDE.md`
   * **`icons` folder** *(contains `icon.svg`, `icon-192.png`, `icon-512.png`, and `icon-maskable-512.png`)*
4. **Drag and drop** all of those selected files and the `icons` folder directly onto the big **"Drag files here to add them to your repository"** box in your browser.
   > **Important:** Wait a few seconds until all files finish uploading and appear in the list below the box. Double-check that you see `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-maskable-512.png`, and `icons/icon.svg` in the list — those icons are what make BenchBuddy install cleanly onto your Pixel 9 Pro Home Screen!
5. Scroll to the bottom of the page and click the green **Commit changes** button.

*(Tip: If you ever prefer a desktop app for future updates, [GitHub Desktop](https://desktop.github.com/) also works without touching a command prompt.)*

### Step 4: Turn On GitHub Pages
1. At the top of your new `benchbuddy` repository page, click the **Settings** tab (gear icon on the top bar).
2. In the left sidebar, scroll down to the **Code and automation** section and click **Pages**.
3. Under **Build and deployment**:
   * Set **Source** to **Deploy from a branch**.
   * Under **Branch**, change `None` to **`main`**, and make sure the folder next to it is set to **`/ (root)`**.
4. Click **Save**.

### Step 5: Verify Your Live App URL (~60 Seconds)
1. Wait about **60 seconds**, then refresh the **Settings -> Pages** browser tab.
2. Near the top of the page, a banner will appear saying:
   **`Your site is live at https://<your-username>.github.io/benchbuddy/`**
3. Click **Visit site** (or the link itself). You should see the dark-mode **BenchBuddy** workbench interface load cleanly!
4. Keep this exact URL handy — you will open it on both your **Google Pixel 9 Pro** and your **Windows Laptop**.

---

## Part 2 — Getting a Free Gemini API Key

BenchBuddy uses Google's **Gemini Vision** AI to read tiny chip markings, explain what mystery boards do, warn about 3.3V vs. 5V logic levels, and give honest `KEEP` / `MAYBE` / `TOSS` verdicts. Google AI Studio offers a generous free tier for personal workbench use.

### Step 1: Open Google AI Studio
1. Go to [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey) in your browser (you can do this on your Windows laptop, or directly in Chrome on your Pixel 9 Pro to make copy-pasting effortless).
2. Sign in with your regular Google account and accept the terms of service if prompted.

### Step 2: Generate & Copy Your Key
1. Click the **Create API key** button.
2. If asked to select a Google Cloud project, choose the default project or click **Create API key in new project**.
3. Once your key appears (a long string of letters and numbers usually starting with `AIza...`), click the **Copy** button next to it.

### Step 3: Keep Your API Key Safe (NEVER Paste It Into GitHub!)
> **CRITICAL SECURITY RULE:** **Never** paste your Gemini API key into any file on GitHub (`index.html`, `vision.js`, etc.). Because your GitHub Pages repository is public, anyone on the internet could find and use a key committed to GitHub.
>
> Instead, you will paste the key **only into BenchBuddy's Settings modal** on your Pixel 9 Pro (in Part 3 below). BenchBuddy stores it privately on your phone inside `localStorage` and never uploads it to GitHub or any third-party server.

*(Tip: If you generated the key on your Windows laptop, the easiest way to get it onto your Pixel 9 Pro is to open `https://aistudio.google.com/apikey` directly in Chrome on your Pixel 9 Pro and tap **Copy**, or use your password manager / Google Keep.)*

---

## Part 3 — Installing BenchBuddy on Your Google Pixel 9 Pro

Installing BenchBuddy as a Progressive Web App (PWA) gives it its own Home Screen icon, full-screen layout (no Chrome address bar clutter), and offline access to your entire parts catalog.

### Step 1: Install BenchBuddy as a Standalone Android App
1. Open **Google Chrome** on your **Google Pixel 9 Pro**.
2. Navigate to your live GitHub Pages URL:
   `https://<your-username>.github.io/benchbuddy/`
3. Tap the **three-dot menu (`⋮`)** in the top-right corner of Chrome.
4. Tap **"Add to Home screen"**.
5. When the dialog pops up asking whether to **Install** the app or create a shortcut, tap **"Install"** *(choose **Install** — not just a plain browser bookmark — so it installs as a true full-screen standalone app with offline caching)*.
6. Wait a few seconds for Android to finish installing. You'll now see the **BenchBuddy** icon on your Pixel 9 Pro Home Screen (and in your app drawer)!

### Step 2: Enter Your API Key & Test the Connection
1. Tap the **BenchBuddy** icon on your Pixel 9 Pro Home Screen to open the app.
2. Tap the **Gear (Settings)** icon in the top-right header *(you will see a pulsing amber dot on the gear whenever no API key is configured yet)*.
3. Tap the **Gemini API Key** field and paste your copied key from Part 2. *(Tap **Show/Hide** if you want to verify there are no stray spaces.)*
4. Leave the **Model Selector** on **`gemini-3.5-flash-lite`** (fast, multimodal, and great on the free tier) — or tap **Load Models for My Key** to fetch the live list of every active Gemini model available for your API key.
5. Tap **Save Settings** (or go straight to **Test Connection**, which automatically saves a working key and model).
6. Within a couple of seconds, you should see a green success message confirming BenchBuddy can reach Gemini!

### Step 3: Google Pixel 9 Pro Macro Focus Photography Tips

The **Google Pixel 9 Pro** has an outstanding built-in Macro Focus lens that can read laser-etched IC markings smaller than a grain of rice — if you trigger it properly:

* **Hold ~2–3 Inches (5–8 cm) Away:** Bring the Pixel 9 Pro close to the circuit board until you see the **yellow flower icon (Macro Focus)** appear in the bottom-left corner of the Pixel Camera viewfinder. That confirms the phone has automatically locked onto its macro lens.
* **Use Bright Bench Lighting — and Angle Slightly:** Place the board under a bright desk lamp or workbench LED. Glossy black IC epoxy packages reflect overhead light like mirrors, which can wash out faint laser-etched part numbers. Tilt the board or phone **15–20 degrees** so the light catches the etched text without causing glare.
* **Steady Your Hands & Tap the Main Chip:** Rest your forearms or wrists on the workbench, tap directly on the biggest black IC chip on the Pixel screen to lock sharp focus, pause half a second, and snap.
* **Shoot BOTH Front & Back:** Always take a **Front** photo (required for AI analysis), and snap a **Back** photo whenever pinout labels (`VCC`, `GND`, `SDA`, `SCL`), `3.3V/5V` jumpers, or silkscreen model numbers (`GY-BME280`, `TP4056`, etc.) are printed on the underside.
* **Dictate Bag Stickers with Voice-to-Text:** If the anti-static bag has a faded sticker, tap **"Clue / Text on Bag (Optional)"** and tap the **microphone icon** on your Pixel keyboard to read it aloud. Gemini combines your spoken clue with both photos for near-100% accuracy.
* **Tear Through a Pile Quickly:**
  1. Tap **`+ Scan Board`** -> snap Front (and optional Back) -> tap **`Analyze with Gemini`**.
  2. Grab a Sharpie and write the giant 4-character code (e.g., **`K7M4`**) right onto the anti-static bag.
  3. Tap **`Save & Scan Next`** to jump straight into the next board!
  4. If Gemini flags a crusty obsolete board as **`TOSS`** and you drop it right in the trash, tap **`Tossed It — Discard & Scan Next`** so junk doesn't clutter your inventory.

---

## Part 4 — Backing Up & Viewing on Your Windows Laptop / Home Mesh Hard Drive

Because BenchBuddy keeps all data privately on your phone, exporting a `.zip` backup takes two taps and gives you both a safe archive and a big-screen catalog on your Windows laptop.

### Step 1: Export a `.zip` Backup from Your Pixel 9 Pro
1. Open **BenchBuddy** on your Pixel 9 Pro.
2. Tap the **Backup / Restore** button in the top header.
3. Tap **Export Backup (`.zip`)**.
4. BenchBuddy bundles your entire catalog (`inventory.json`) and a clean `images/` folder of compressed `.jpg` photos (`K7M4_front.jpg`, `K7M4_back.jpg`, etc.) into a single date-stamped file:
   `BenchBuddy_Backup_YYYY-MM-DD_Nparts.zip` *(for example, `BenchBuddy_Backup_2026-12-16_62parts.zip`)*.
5. Android saves this file into your Pixel's **Downloads** folder.

### Step 2: Copy the `.zip` File to Your Windows Laptop or Home Mesh Drive

Use whichever transfer method you like best:

* **Option A — Quick Share (Fast & Wireless):**
  1. On your Pixel 9 Pro, open the **Files** app -> **Downloads**.
  2. Long-press `BenchBuddy_Backup_YYYY-MM-DD_Nparts.zip` -> tap **Share** -> **Quick Share**.
  3. Select your Windows laptop to send the `.zip` directly over local Wi-Fi.
* **Option B — USB-C Cable:**
  1. Plug your Pixel 9 Pro into your Windows laptop with a USB-C cable.
  2. Swipe down on your Pixel notification shade, tap **"Charging this device via USB"**, and select **File Transfer**.
  3. On Windows, open File Explorer -> `This PC -> Pixel 9 Pro -> Internal shared storage -> Download` and copy the `.zip` file to your laptop.
* **Option C — Google Drive:**
  1. Share the `.zip` from Pixel **Downloads** to a folder in **Google Drive**.
  2. Download it on your Windows laptop whenever you want to browse on a big screen.
* **Option D — Home Mesh Network USB Hard Drive:**
  1. Copy the `.zip` file from your Windows laptop (or directly from your Pixel using an SMB-capable file manager) into a folder on your home mesh network hard drive (for example, `\\<router-ip>\Backup\BenchBuddy\`).
  2. Keeping date-stamped `.zip` files on your mesh drive gives you a permanent, human-readable archive (you can even unzip it in Windows Explorer anytime to browse the raw `.jpg` photos and `inventory.json`).

### Step 3: Load & Browse Your Catalog on Your Windows Laptop
1. Open **Google Chrome** or **Microsoft Edge** on your Windows laptop.
2. Go to your exact same GitHub Pages URL:
   `https://<your-username>.github.io/benchbuddy/`
   *(Note: You do **not** need to enter a Gemini API key on your laptop unless you also plan to run AI scans from your laptop.)*
3. Click the **Backup / Restore** button in the top header.
4. Under **Import Backup (`.zip`)**, choose your `BenchBuddy_Backup_YYYY-MM-DD_Nparts.zip` file.
5. BenchBuddy previews how many parts and photos are inside the backup and gives you two clear choices:
   * **Replace Entire Inventory** *(Recommended for your Windows laptop)*: Clears the laptop's old snapshot and creates a clean, exact mirror of your Pixel 9 Pro backup (so any parts you deleted on your phone are also gone on your laptop).
   * **Merge / Update**: Keeps existing parts already on this device, adds any new Sharpie IDs from the `.zip`, and updates matching Sharpie IDs. Ideal if you edited notes on one device and don't want to lose newer scans on the other.
6. Now enjoy the wide 2–3 column desktop grid! Type a Sharpie code like `K7` into the search bar to jump straight to `K7M4`, search by spec like `3.3V`, `I2C`, or `ESP32`, and click any board photo to zoom in with your mouse wheel.

---

## Part 5 — Updating BenchBuddy Later (GitHub Pages + Pixel 9 Pro)

Whenever you get updated BenchBuddy files (for example, new features or updated Gemini model defaults), updating your live app takes under two minutes — still with **zero command-line tools**, and **without losing your saved inventory or API key**:

### Step 1: Upload the Updated Files on GitHub (Windows Laptop)
1. Open your `benchbuddy` repository on [https://github.com](https://github.com) in Chrome or Edge on your Windows laptop.
2. Above the file list on the right side, click the **Add file** button -> choose **Upload files**.
3. Open your updated BenchBuddy folder in Windows **File Explorer**, select the updated files (such as `vision.js`, `app.js`, `styles.css`, `sw.js`, `SETUP_GUIDE.md`, and `README.md` — or select all files), and **drag and drop** them onto GitHub's upload box.
   *(GitHub automatically replaces the old files that have the same names.)*
4. Scroll to the bottom, optionally type a short note like `Update Gemini models`, and click the green **Commit changes** button.

### Step 2: Wait ~60 Seconds for GitHub Pages to Republish
1. Wait about **60 seconds** while GitHub Pages publishes your updated files.
2. *(Optional)* You can click the **Actions** tab at the top of your repository to watch the **`pages build and deployment`** circle turn into a green checkmark.

### Step 3: Reload BenchBuddy on Your Google Pixel 9 Pro
1. Open the **BenchBuddy** app on your **Google Pixel 9 Pro** (while connected to Wi-Fi or mobile data).
2. BenchBuddy checks for updates automatically in the background. When the new version finishes downloading, a banner appears at the bottom saying **"A newer version of BenchBuddy is ready"** with a **Reload** button — tap **Reload**!
3. If you don't see the Reload button right away, swipe BenchBuddy closed from your Android recent apps switcher and reopen it once (or open your GitHub Pages URL in Chrome and pull down to refresh).
4. **Your data is safe:** Updating the app files on GitHub Pages never erases your IndexedDB inventory, saved photos, or Gemini API key. *(Exporting a quick `.zip` backup first is still a great habit!)*

---

## Part 6 — Troubleshooting & FAQ

### Does BenchBuddy work offline?
**Yes!** After your first visit (or installing it on your Pixel 9 Pro), BenchBuddy caches its interface locally. Browsing your inventory, instant search & filtering, zooming into saved photos, editing notes/quantities, adding boards via **Manual Entry**, and exporting/importing `.zip` backups all work **100% offline**. Only **Analyze with Gemini**, **Load Models for My Key**, and **Test Connection** require an internet connection.

### What if a photo is slightly blurry or the chip markings are faded?
BenchBuddy tells Gemini to give its best educated guess clearly in the summary rather than crashing or making up fake certainty. If a scan comes back uncertain:
1. Move your Pixel 9 Pro to **2–3 inches away** and wait for the **yellow flower Macro Focus** icon.
2. Tilt the board slightly to remove overhead lamp glare from shiny black epoxy chips.
3. Add a **Back** photo if there are pin labels or silkscreen model numbers on the underside.
4. Type or voice-dictate any text from the anti-static bag sticker into **Clue / Text on Bag**.

### What if Google releases a newer Gemini model (or retires an older one)?
You never need to edit code or re-upload anything to GitHub!
1. Tap the **Gear (Settings)** icon in BenchBuddy.
2. Tap **Load Models for My Key** right next to the Gemini Vision Model dropdown. BenchBuddy asks Google AI Studio live for every currently active Gemini model that works with your API key and adds them under **Active Models for Your Key** in the dropdown!
3. Pick any active model from the list (or pick **Custom Model Override...** to type a model ID manually), then tap **Test Connection** to verify and save it.

### Why am I seeing "Invalid API Key", "Model Not Found (404)", or "Quota Exceeded"?
* **Invalid API Key:** Open **Settings**, tap **Show/Hide** on your key, make sure there are no accidental spaces or missing characters, and re-paste cleanly from `https://aistudio.google.com/apikey`.
* **Model Not Found (HTTP 404):** Google periodically retires older preview or legacy Gemini models. Open **Settings**, switch to **`gemini-3.5-flash-lite`** (or tap **Load Models for My Key** to pick an active model), and tap **Test Connection**.
* **Quota / Rate Limit Exceeded:** Google AI Studio's free tier has per-minute and daily request limits. Wait 60 seconds and try again, or switch to **`gemini-3.5-flash-lite`** (which offers the fastest speed and most generous free-tier allowance).

### Why are some letters and numbers missing from Sharpie IDs?
Thick Sharpie ink bleeds on slick plastic anti-static bags, making characters like `0` and `O`, or `5` and `S`, impossible to tell apart months later. BenchBuddy uses a strict **25-character Sharpie-safe alphabet** (390,625 unique 4-character codes) that bans all 11 look-alike characters:

| Status | Characters | Why |
| :--- | :--- | :--- |
| **Allowed Numbers (5)** | `3`, `4`, `6`, `7`, `9` | Distinct shapes even with thick marker bleed |
| **Allowed Letters (20)** | `A`, `C`, `D`, `E`, `F`, `G`, `H`, `J`, `K`, `M`, `N`, `P`, `Q`, `R`, `T`, `U`, `V`, `W`, `X`, `Y` | Clear uppercase strokes with no numeric twins |
| **Banned (11)** | `0`/`O`, `1`/`I`/`L`, `2`/`Z`, `5`/`S`, `8`/`B` | Commonly confused when handwritten with a Sharpie |

*(If you already wrote a valid 4-character code on a bag, you can tap **Edit ID** during triage to type it in, or tap **Re-roll ID** anytime to generate a fresh unused code.)*
