# TinySide 小锦囊

> **All-in-One Side Panel Toolbox (30+ Everyday, Dev & AI Tools, MV3 + WXT)**
> 浏览器侧边栏全能工具箱：24 个现代整合工具（覆盖 30+ 经典效率、开发与 AI 能力），Manifest V3 原生合规，全本地离线处理。

---

## Highlights / 核心特性

- **Dual-Mode Architecture / 双模态自适应**：支持紧凑型侧边栏（`Alt+Shift+S`）与独立大屏 Workspace 无缝切换，并通过 IndexedDB 令牌自动传递当前输入状态。
- **Zero-Latency Command Palette / 零延迟命令面板**：`Cmd/Ctrl+K` 瞬时呼出，内置剪贴板智能嗅探（粘贴时间戳、JWT、JSON、颜色值、正则等自动置顶推荐对应工具）。
- **Web Worker Offloading / 重计算全异步卸载**：10MB JSON 解析与格式化在独立 Worker 中完成（实测 `< 500 ms`），主线程零阻塞；`lossless-json` 保障 18 位以上大整数（Snowflake ID）无损往返。
- **Strict Minimal MV3 Permissions / 极简权限与隔离**：零 `host_permissions`、零静态 `content_scripts`；网页 JSON 美化与标尺通过 `registration: 'runtime'` + Shadow DOM 隔离按需注入，绝不污染宿主页面样式。
- **100% Local & BYOK AI / 本地离线与自带密钥**：所有工具均在浏览器本地运行；AI 助手采用 BYOK（Bring Your Own Key）直连用户指定的 OpenAI 兼容接口或本地 Ollama，API Key 仅保存在 `chrome.storage.local`。

---

## 24-Tool Matrix / 全量工具矩阵

### Wave 1: Core Dev Tools / 核心研发工具 (8)
| ID | Name | Capabilities |
|---|---|---|
| `json-format` | JSON Formatter | Worker 格式化、压缩、排序、去转义、18+ 位 BigInt 无损、虚拟化树形视图、JSONPath、网页自动美化 |
| `json-diff` | JSON Diff | Worker 结构化对比、差异定位与过滤、键排序比对 |
| `en-decode` | Encode / Decode | JWT 本地解析、Base64、URL、Unicode、HTML 实体、MD5/SHA、Gzip (`CompressionStream`)、Hex、Cookie |
| `datetime-calc` | DateTime Calculator | Unix 秒/毫秒/微秒、Windows FILETIME、ISO、多时区、时间加减、多语言代码生成 |
| `regexp-tester` | RegExp Tester | Worker 实时高亮匹配、分组提取、批量替换、1500ms ReDoS 超时保护 |
| `radix-color` | Radix & Color | BigInt 2–36 进制无损互转、HEX/RGB/HSL/OKLCH 互转、WCAG 对比度预览 |
| `code-formatter` | Code Formatter | Prettier Standalone + `sql-formatter`（Worker 懒加载）支持 JS/TS/CSS/HTML/JSON/SQL |
| `api-client` | API Client | HTTP REST + WebSocket 调试、动态可选 CORS 权限申请、Dexie 历史记录 |

### Wave 2: Page & Media Tools / 页面调试与图像工具 (7)
| ID | Name | Capabilities |
|---|---|---|
| `page-capture` | Page Capture | 可视区域截屏、Offscreen Canvas 全页滚动拼接、标注画布与导出 |
| `color-picker` | Color Picker | 原生 `EyeDropper` 取色 + 标签页截图放大镜兜底、历史色板 |
| `page-ruler` | Page Ruler | 运行时 Shadow DOM 网页标尺、元素盒模型测距、单位换算 |
| `qrcode-barcode` | QR & Barcode | 二维码生成/解码（`qrcode` + `jsqr`）与条形码生成（`jsbarcode`） |
| `image-base64` | Image <-> Base64 | 图片文件/剪贴板与 Base64 双向互转、体积预估与下载 |
| `svg-converter` | SVG Converter | `DOMPurify` XSS 清洗后渲染导出 PNG / JPG / WebP（自定义倍率与背景） |
| `perf-monitor` | Perf Monitor | Core Web Vitals、Navigation Waterfall 与资源加载耗时监控 |

### Wave 3: Data & Productivity / 数据处理与效率工具 (7)
| ID | Name | Capabilities |
|---|---|---|
| `page-monkey` | Page Monkey | 基于官方 `chrome.userScripts` 可选权限的网页脚本管理（零 `eval`） |
| `sheet-converter` | Sheet Converter | Excel / CSV 互转 JSON / SQL / TypeScript Interface（`xlsx` + `papaparse` Worker） |
| `data-mock` | Data Mock | 中英文测试数据批量生成（含合法校验位模拟身份证号）、导出 JSON/CSV/SQL |
| `id-password` | ID & Password | UUID v4/v7、NanoID、Snowflake 位段反解析、CSPRNG 高熵随机密码 |
| `crontab` | Crontab | 5/6 位表达式解析、中英文语义解释、未来执行时间推演 |
| `markdown-notes` | Markdown Notes | Markdown 笔记与转换（`marked` + `DOMPurify` + `turndown` + Dexie 本地存储） |
| `visual-studio` | Visual Studio | 纯 SVG 图表、思维导图与海报生成导出 |

### Wave 4: AI & Platform / AI 能力与扩展底座 (2)
| ID | Name | Capabilities |
|---|---|---|
| `ai-assistant` | AI Assistant | BYOK 流式 SSE 对话（支持 OpenAI 兼容接口与本地 Ollama） |
| `tool-manager` | Tool Manager | 24 个工具启用/收藏开关、Zod 全局配置导入导出、可选权限可视化管理 |

---

## Installation / 安装使用

### 1. From GitHub Releases / 从 Release 下载安装
1. 前往 [GitHub Releases](https://github.com/frankdeng-github/TinySide/releases) 下载对应浏览器的压缩包：
   - Chrome / Chromium：`tinyside-*-chrome.zip`
   - Microsoft Edge：`tinyside-*-edge.zip`
2. 解压下载的 `.zip` 文件到本地目录。
3. 打开 `chrome://extensions`（或 `edge://extensions`），开启右上角 **开发者模式（Developer mode）**。
4. 点击 **加载已解压的扩展程序（Load unpacked）**，选择解压后的目录即可使用。

> **Store Upload / 商店上架**：`tinyside-*-chrome.zip` 与 `tinyside-*-edge.zip` 已按 Chrome Web Store 与 Microsoft Edge Add-ons 规范打包，可直接上传至对应开发者后台提交审核。

### 2. Build from Source / 从源码构建

```bash
pnpm install --frozen-lockfile
pnpm build        # Chrome MV3 -> .output/chrome-mv3
pnpm build:edge   # Edge MV3   -> .output/edge-mv3
pnpm zip          # Chrome zip -> .output/tinyside-*-chrome.zip
pnpm zip:edge     # Edge zip   -> .output/tinyside-*-edge.zip
```

---

## Verification / 质量门禁

```bash
pnpm typecheck    # WXT prepare + TypeScript strict check
pnpm lint         # ESLint 9 + eslint-plugin-boundaries
pnpm test         # Vitest unit tests (44 test files)
pnpm bench        # 10MB JSON Worker benchmark (<= 1500 ms budget)
pnpm test:e2e     # Playwright real extension E2E suite (11 tests)
```

---

## Privacy & Permissions / 隐私与权限

TinySide adheres to a strict zero-telemetry, local-first privacy policy. See [PRIVACY.md](./PRIVACY.md) for full details.
