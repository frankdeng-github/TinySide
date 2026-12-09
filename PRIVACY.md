# TinySide 小锦囊 — Privacy Policy / 隐私政策

*Last updated: 2026-12-09*

## English

1. **Zero Telemetry & Zero Tracking:** TinySide does not collect, log, sell, or transmit any analytics, usage telemetry, browsing history, or personal data.
2. **100% Local Processing:** All 24 developer and productivity tools (JSON formatting, encoding/decoding, timestamps, screenshots, color picking, QR codes, spreadsheets, Markdown notes, charts, and userscripts) run locally inside your browser.
3. **Storage:** Preferences are stored via `chrome.storage.sync` / `chrome.storage.local`; local drafts, notes, and userscripts are stored in your browser's local IndexedDB.
4. **BYOK AI Assistant:** When you use the AI Assistant, your API key is stored **exclusively in `chrome.storage.local`** (never synced) and requests are sent directly from your browser to the endpoint you configure (e.g., OpenAI or local Ollama). TinySide operates no proxy servers.
5. **Optional Permissions:** Site access (`optional_host_permissions`) and `userScripts` (`optional_permissions`) are requested only when you explicitly enable Web JSON Auto-Beautify, API CORS bypass, or Page Monkey userscripts.
6. **Contact & Support:** For privacy questions or bug reports, please open an issue at [github.com/frankdeng-github/TinySide/issues](https://github.com/frankdeng-github/TinySide/issues).

## 简体中文

1. **零遥测与零追踪：** 小锦囊（TinySide）不收集、不记录、不出售也不上传任何使用统计、埋点、浏览历史或个人数据。
2. **全本地离线处理：** 全部 24 项效率与开发工具（JSON 格式化、编解码、时间戳、截屏、取色、二维码、表格转换、Markdown 笔记、图表生成、脚本管理等）均在浏览器本地运行。
3. **数据存储：** 偏好设置保存在浏览器 `chrome.storage`，本地草稿、笔记与脚本保存在浏览器本地 IndexedDB 中。
4. **AI 助手（BYOK 自带密钥）：** 您填写的 API Key **仅保存在本地 `chrome.storage.local`**（不参与云同步），对话请求由浏览器直连您指定的接口（如 OpenAI 或本地 Ollama），不经过任何第三方中转服务器。
5. **按需申请可选权限：** 站点访问权限（`optional_host_permissions`）与 `userScripts` 权限仅在您主动开启网页 JSON 自动美化、API 跨域调试或网页油猴脚本时才向您申请。
6. **联系与反馈：** 如对隐私政策有疑问或需反馈问题，请前往 [github.com/frankdeng-github/TinySide/issues](https://github.com/frankdeng-github/TinySide/issues) 提交 Issue。
