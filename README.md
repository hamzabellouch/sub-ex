# SUB

A modern, lightweight, privacy-focused browser extension for real-time live video subtitle translation across web videos (YouTube, LinkedIn, Facebook, and HTML5 video players), supporting both single video pages and dynamic scrolling feeds.

<img width="6000" height="3375" alt="scan-qr" src="https://github.com/user-attachments/assets/52ba5019-3b93-46fc-96b7-6ccdba7a3722" />

Compatible with all major browsers: **Chrome, Brave, Edge, Opera, Vivaldi (Chromium-based)** and **Mozilla Firefox**.

### <a name="Features"></a> ⭐ Features

- **Real-Time Progressive Subtitle Translation:** Captures and translates live video captions smoothly in real time across YouTube, LinkedIn, Facebook, and standard HTML5 `<video>` elements—including dynamic scrolling feeds.
- **12 Target Languages:** Translate video subtitles into **Arabic, English, French, Spanish, German, Turkish, Italian, Portuguese, Russian, Japanese, Korean, and Chinese**.
- **Flexible Display Modes:** Choose between **Target Language Only**, **Bilingual (Target + Original)**, or **Original Language Only** directly from the popup.
- **Customizable Subtitle Overlay:** Adjust **Subtitle Font Size** (`Small 17px`, `Medium 21px`, `Large 25px`, `Extra Large 30px`), **Background Opacity** (`65%`, `84% Glassmorphism`, `98% Solid Dark`), and **Subtitle Style** (`Modern Card` or `Classic Compact`).
- **Multi-Tier Translation Failover & Local Cache:** Built-in `FreeGoogleTranslator` client with redundant public endpoints and an in-memory translation cache (up to 500 entries) for fast, zero-API-key translation.
- **Zero Tracking & Zero Ads:** Zero analytics SDKs, zero telemetry trackers, zero accounts required, and zero advertisements.



### <a name="RepositoryStructure"></a> 📁 Repository Structure

```text
SUB/
├── chromium/                  # Extension build directory for Chrome, Brave, Edge, Opera, Vivaldi
│   ├── icons/                 # Extension logo & action icons (16px, 48px, 128px PNGs)
│   ├── lib/                   # Shared libraries (free-translator.js, storage.js)
│   ├── popup/                 # Popup UI, settings controls, and styles (popup.html, popup.js, popup.css)
│   ├── scripts/               # Background service worker & content scripts (background.js, content.js, content.css)
│   └── manifest.json          # Chromium Manifest V3 configuration (Service Worker)
│
├── firefox/                   # Extension build directory for Mozilla Firefox
│   ├── icons/                 # Extension logo & action icons (16px, 48px, 128px PNGs)
│   ├── lib/                   # Shared libraries (free-translator.js, storage.js)
│   ├── popup/                 # Popup UI, settings controls, and styles (popup.html, popup.js, popup.css)
│   ├── scripts/               # Background script & content scripts (background.js, content.js, content.css)
│   └── manifest.json          # Firefox Manifest V3 configuration (with Gecko ID)
│
├── .gitignore                 # Prevents tracking of temporary files and OS metadata
├── LICENSE                    # Apache 2.0 open-source license
├── NOTICE                     # Attribution and license notice
├── PRIVACY_POLICY.md          # Comprehensive dual-language privacy policy and data governance
├── README.md                  # Project documentation, feature overview, and installation guide
└── SECURITY.md                # Security policy, CSP enforcement, and vulnerability reporting
```



### <a name="InstallationUsage"></a> ⚙️ Installation & Usage

### <a name="ForChromiumBasedBrowsers"></a> 🌐 For Chromium-Based Browsers (Chrome, Brave, Edge, Opera)

1. Open your Chromium-based browser and navigate to:
   - **Google Chrome / Brave / Opera:** `chrome://extensions/`
   - **Microsoft Edge:** `edge://extensions/`

2. Enable **Developer mode** (toggle located in the top-right corner).

3. Click **Load unpacked**.

4. Select the `chromium` directory:

```text
chromium/
├── icons/
├── lib/
├── popup/
├── scripts/
└── manifest.json
```

5. The extension is now loaded and visible in your browser toolbar!

### <a name="ForMozillaFirefox"></a> 🦊 For Mozilla Firefox

1. Open **Mozilla Firefox** and navigate to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select the `manifest.json` file inside the `firefox` directory:

```text
firefox/
└── manifest.json
```

4. The extension is now loaded and ready for immediate use.

> [!NOTE]
> For permanent installation in Firefox, the extension can be packaged and signed through [addons.mozilla.org](https://addons.mozilla.org) as an unlisted self-distributed add-on to generate a signed `.xpi` package.



### <a name="HowToUse"></a> 🖱️ How to Use

1. **Configure Subtitle Preferences:**
   - Click the **SUB** icon in your browser toolbar to open the popup.
   - Select your **Audio Target Language**, **Subtitle Font Size**, **Background Opacity**, **Subtitle Style**, and **Subtitle Display** mode.

2. **Start Live Subtitle Translation:**
   - Open any supported video page (e.g., YouTube, LinkedIn, Facebook, or any HTML5 video).
   - Click **Start Subtitles** in the popup to activate the real-time subtitle overlay.

3. **Stop Anytime:**
   - Click the toggle button in the popup again whenever you want to disable the subtitle overlay.



### <a name="Privacy & Safety"></a> 🛡️ Privacy & Safety

- **Local Settings Storage:** All subtitle appearance and language preferences are stored strictly on your device via `storage`.
- **Zero Behavioral Tracking:** SUB includes zero analytics trackers, telemetry pings, advertising SDKs, or user accounts.
- **Minimal Translation Requests:** Only the active video caption text snippets are sent over HTTPS with `credentials: 'omit'` to public Google Translate endpoints for translation—no cookies, browsing history, or personal identifiers are transmitted.
- **Strict Content Security Policy:** Extension pages enforce `script-src 'self'; object-src 'self'` with all runtime scripts bundled locally.



### <a name="Copyright©2026"></a> Copyright © 2026

Thank you for engaging with us. For inquiries or collaboration, please contact:  
hamzabellouchcontact@gmail.com

Stay connected and follow us on:  
[WhatsApp](https://whatsapp.com/channel/0029Vb7MArw0LKZMpjjqOk2P) | [Facebook](https://facebook.com/hamzabellouch1) | [Instagram](https://instagram.com/hamzabellouch0) | [Twitter](https://twitter.com/hamzabellouch0) | [Telegram](https://t.me/hammzabellouch) | [LinkedIn](https://www.linkedin.com/in/hamzabellouch)
