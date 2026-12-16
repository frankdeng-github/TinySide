# Privacy Practices, Permission Justifications & Reviewer Notes

> Direct copy-paste answers for the **Chrome Web Store Privacy Practices** tab and **Microsoft Edge Partner Center Certification** form.

---

## 1. Single Purpose Description (Chrome Web Store Required)

```text
TinySide is an all-in-one local browser side-panel developer and productivity toolbox that gives users quick, unified access to 27 offline tool modules (30+ utilities covering formatting, encoding, timestamp, page inspection, media, image studio, text diff/transform, local PDF processing, data conversion, and BYOK AI) directly from the browser side panel or a companion workspace tab.
```

---

## 2. Permission Justifications (Exact Manifest Permissions)

### `storage`
```text
Used to persist user preferences (theme, UI language, favorite tools, disabled tools, last active tool, and JSON auto-beautify authorized origins) via chrome.storage.sync, handoff tool state via chrome.storage.session, and user-configured BYOK AI endpoint/API key exclusively in chrome.storage.local.
```

### `sidePanel`
```text
Used to render the core TinySide compact side-panel user interface (sidepanel.html) alongside the active webpage when opened from the popup launcher, keyboard shortcut (Alt+Shift+S), context menu, or toolbar icon.
```

### `contextMenus`
```text
Used to register a single selection context-menu item ("Format JSON in TinySide") so users can highlight JSON text on any webpage and open it directly in the Side Panel JSON Formatter.
```

### `activeTab`
```text
Used strictly on explicit user gesture to inspect or capture the currently active tab for on-demand tools: visible/full-page screenshot capture (Page Capture), screenshot magnifier fallback (Color Picker), element spacing measurement (Page Ruler), performance metrics collection (Perf Monitor), one-click active-tab JSON beautification (JSON Formatter), and reading selected text into the AI Assistant.
```

### `scripting`
```text
Used to programmatically inject isolated Shadow DOM UI scripts (Web JSON Viewer and Page Ruler) or execute read-only page metric/scroll/selection helpers on the active tab only when triggered by the user, and to dynamically register/unregister the opt-in Web JSON Viewer only for user-authorized origins. No static content scripts are injected automatically.
```

### `offscreen`
```text
Used to create a temporary MV3 offscreen document with an HTML Canvas to stitch multiple viewport screenshot slices into a single full-page PNG image locally, since Manifest V3 Service Workers do not have DOM Canvas access.
```

### Optional Permission: `userScripts`
```text
Strictly optional and never requested on install. Requested only when the user explicitly opens the Page Monkey tool and chooses to register personal userscripts via the official Manifest V3 chrome.userScripts API instead of eval or unsafe dynamic execution.
```

### Optional Host Permissions: `https://*/*`, `http://*/*`
```text
Strictly optional and never requested on install (manifest.host_permissions is empty). Requested only when the user explicitly clicks "Authorize current site" or "Authorize all HTTP(S) sites" in Settings for automatic Web JSON Beautification, or grants an origin in the API Client or BYOK AI Assistant tool to reach CORS-restricted endpoints. Users can revoke any authorized origin at any time in Settings or Tool Manager.
```

---

## 3. Remote Code Certification

- **Are you using remote code?** -> **No, I am not using remote code.**
- **Justification (if prompted):**
  ```text
  All JavaScript, CSS, Web Workers, fonts, and libraries (CodeMirror, Prettier standalone, sql-formatter, lossless-json, DOMPurify, qrcode, jsqr, jsbarcode, xlsx, papaparse, pdf-lib, marked, turndown) are 100% bundled locally inside the extension package at build time. TinySide never downloads or executes remote code, and forbids eval and new Function.
  ```

---

## 4. Data Usage & Privacy Disclosures

- **Privacy Policy URL:**
  `https://github.com/frankdeng-github/TinySide/blob/main/PRIVACY.md`
- **User Data Collection Checkboxes:**
  Leave **ALL** data collection categories **unchecked** (TinySide collects zero personal, behavioral, authentication, web history, or telemetry data).
- **Certification Checkboxes (check all 3):**
  - [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
  - [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
  - [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

---

## 5. Notes for Reviewer / Certification Instructions

```text
No login or account is required to test TinySide. All 27 tool modules run 100% locally in the browser.

Quick verification steps:
1. Click the TinySide toolbar icon to open the Popup launcher (380x560).
   - Type or paste a 13-digit timestamp (e.g. 1786543219876) or JSON string to verify instant smart detection.
   - Click "Open Side Panel" (or press Alt+Shift+S) to open the Side Panel.
2. In the Side Panel:
   - Verify the default JSON Formatter formats the built-in BigInt JSON sample losslessly and switches between Code and Tree views.
   - Click the top-left "Menu" back button to open the categorized Tools Menu and switch to any of the 27 tools (including Image Studio, Text Workbench, and Local PDF Toolkit).
   - Press Cmd/Ctrl+K (or click the Search chip) to test the Command Palette.
   - Click the language toggle button in the top bar to cycle between Chinese, English, and Bilingual (EN/中文).
   - Click the "Open in new tab" icon to expand into the full-width Workspace tab with input handoff.
3. Active-tab tools (test on any standard https:// webpage, not chrome:// pages):
   - Open "Page Capture" -> click "Capture Visible" or "Capture Full Page" (uses activeTab + scripting + offscreen Canvas).
   - Open "Page Ruler" -> toggle ruler to inspect elements inside an isolated Shadow DOM overlay (Esc exits).
   - Open "Perf Monitor" -> collect Core Web Vitals & Navigation Timing (or click Demo Sample).
4. Optional permissions:
   - Open Settings -> "Web JSON Auto-Beautify" to verify host permissions are requested only on explicit click and can be revoked immediately.
   - Open "AI Assistant" -> BYOK tool that connects directly to user-supplied OpenAI-compatible or local Ollama endpoints; no credentials are bundled or transmitted to TinySide servers.
```
