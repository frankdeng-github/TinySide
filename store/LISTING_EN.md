# TinySide — Store Listing Copy (English / Primary)

> Ready to copy-paste into **Chrome Web Store Developer Dashboard** and **Microsoft Edge Partner Center**.

## Basic Fields

- **Chrome Web Store Title** (64 / 75 chars, auto-loaded from `_locales/en/messages.json`):
  `TinySide - Side Panel Toolbox (Screenshot, Color, QR, JSON & AI)`
- **Microsoft Edge Title** (40 / 45 chars, auto-loaded from `_locales/en/messages.json`):
  `TinySide - All-in-One Side Panel Toolbox`
- **Short Description / Summary** (129 / 132 chars, auto-loaded from `_locales/en/messages.json`):
  `30+ everyday & dev tools in your browser side panel: screenshot, color picker, QR, JSON & AI. Built-in Cmd/Ctrl+K palette. Local.`
- **Primary Category**:
  - Chrome Web Store: `Developer Tools` (Workflow & Planning / Developer Tools)
  - Microsoft Edge Add-ons: `Developer Tools`
- **Official Website / Homepage URL**: `https://github.com/frankdeng-github/TinySide`
- **Support URL**: `https://github.com/frankdeng-github/TinySide/issues`
- **Privacy Policy URL**: `https://github.com/frankdeng-github/TinySide/blob/main/PRIVACY.md`
- **Supported Locales**: `en` (default), `zh_CN`, `zh_TW`, `ja`, `ko`

---

## Detailed Description (Copy-Paste Ready)

TinySide packs 24 modern developer and everyday utilities (covering 30+ capabilities) directly into your browser's Side Panel, a quick Popup launcher, and a full-width Workspace tab — all running 100% locally with Manifest V3 compliance.

### Why TinySide

- **Side Panel + Wide Workspace**: Open instantly with `Alt+Shift+S`, browse all tools from the built-in Tools Menu, or expand any tool into a split-pane Workspace tab while preserving your current input.
- **Zero-Latency Command Palette (`Cmd/Ctrl+K`)**: Jump to any tool in milliseconds or paste text (timestamps, JSON, JWTs, cron expressions, colors, Base64, Data URIs) for automatic smart detection.
- **Worker-Offloaded Performance**: Multi-megabyte JSON formatting, diffing, regex testing, code formatting, and spreadsheet conversion run inside dedicated Web Workers so your browser stays responsive. Supports lossless 18+ digit BigInt JSON (Snowflake IDs).
- **3-Mode UI Language Switching**: Switch instantaneously between English, 简体中文, and English-primary Bilingual (`EN / 中文`) modes, plus Light, Dark, and System themes.
- **Privacy First & Minimal Permissions**: Zero analytics, zero telemetry, zero remote code, and zero automatic host permissions. Site access and `userScripts` are strictly opt-in.

### 24 Included Tools

**Dev & Code**
- **JSON Formatter**: Format, minify, sort keys, escape/unescape, lossless 18+ digit BigInt support, virtualized Tree View with JSONPath, and opt-in Shadow DOM web JSON beautifier.
- **JSON Diff**: Worker-based structural JSON comparison with key sorting and difference filtering.
- **RegExp Tester**: Real-time match highlighting, capture group extraction, replacement, and ReDoS timeout protection.
- **Code Formatter**: Format and minify JavaScript, TypeScript, CSS, HTML, JSON, and SQL locally.
- **API Client**: REST and WebSocket request debugger with local history and opt-in CORS authorization.
- **Tool Manager**: Enable/disable tools, manage favorites, import/export settings, and inspect optional permissions.

**Encode, Time & IDs**
- **Encode / Decode**: Local JWT inspector, Base64, URL, Unicode, HTML entities, MD5/SHA hashes, Gzip, Hex, and Cookie parsing.
- **Timestamp Converter**: Unix seconds/milliseconds/microseconds, Windows FILETIME, ISO 8601, multi-timezone clocks, date arithmetic, and code snippets.
- **Radix & Color**: Lossless BigInt base 2–36 conversion plus HEX, RGB, HSL, OKLCH conversion and WCAG contrast checks.
- **ID & Password**: UUID v4/v7, NanoID, Snowflake ID bit-field decoder, and cryptographically secure password generator.
- **Crontab**: 5-field and 6-field cron parser with human-readable explanations and upcoming execution schedules.

**Page, Media & Design**
- **Page Capture**: Visible viewport capture, full-page scrolling capture stitched locally via Offscreen Canvas, plus built-in annotation tools.
- **Color Picker**: Native `EyeDropper` pixel sampling with a tab-capture magnifier fallback and swatch history.
- **Page Ruler**: On-demand Shadow DOM element box-model and spacing inspector with px/rem conversion.
- **QR & Barcode**: Offline QR code generation/decoding and barcode generation.
- **Image <-> Base64**: Bidirectional image and Base64 converter with size estimation and download.
- **SVG Converter**: DOMPurify-sanitized SVG preview and PNG/JPG/WebP export with custom scale and background.
- **Perf Monitor**: Core Web Vitals, Navigation Timing waterfall, and resource breakdown for the active tab.
- **Visual Studio**: Local SVG chart, mindmap, and poster generator.

**Data, Notes & AI**
- **Sheet Converter**: Convert Excel (`.xlsx`) and CSV to JSON, SQL, or TypeScript interfaces locally.
- **Data Mock**: Generate structured English and Chinese mock datasets and export as JSON, CSV, or SQL.
- **Markdown Notes**: Local Markdown scratchpad and HTML-to-Markdown converter persisted in IndexedDB.
- **Page Monkey**: Manage personal userscripts via the official MV3 `chrome.userScripts` optional permission (no `eval`).
- **AI Assistant (BYOK)**: Streaming chat connected directly from your browser to your own OpenAI-compatible API or local Ollama instance. Your API key stays exclusively in `chrome.storage.local`.

### Keyboard Shortcuts

- `Alt+Shift+S`: Open TinySide Side Panel
- `Cmd/Ctrl+K`: Open Command Palette / Smart Paste Detection
