# 小锦囊 TinySide — 商店详情页文案（简体中文）

> 可直接复制到 **Chrome Web Store（中文区域化）** 与 **Microsoft Edge Add-ons（中文区域化）** 后台表单。

## 基础字段

- **Chrome / Edge 标题**（45 / 45 字符，自动读取 `_locales/zh_CN/messages.json`）：
  `小锦囊 TinySide - 浏览器侧边栏全能工具箱（截屏/取色/二维码/JSON/AI）`
- **简短说明 / 摘要**（82 / 132 字符，自动读取 `_locales/zh_CN/messages.json`）：
  `浏览器侧边栏里的30+效率神器：长截屏、页面取色、二维码、图片转换、JSON格式化与AI助手。快捷键一键呼出，内置Cmd/Ctrl+K命令面板，本地离线处理更安全。`
- **分类**：开发者工具（Developer Tools）
- **官方网站**：`https://github.com/frankdeng-github/TinySide`
- **支持链接**：`https://github.com/frankdeng-github/TinySide/issues`
- **隐私政策链接**：`https://github.com/frankdeng-github/TinySide/blob/main/PRIVACY.md`

---

## 详细说明（可直接复制粘贴）

小锦囊（TinySide）将 24 个现代开发与日常效率工具（覆盖 30+ 高频能力）整合进浏览器侧边栏、快捷启动弹窗与大屏 Workspace 工作台，严格遵循 Manifest V3 规范，100% 本地离线运行。

### 核心特点

- **侧边栏 + 大屏工作台双模态**：按下 `Alt+Shift+S` 一键呼出侧边栏，支持在工具页与分类工具菜单间随时往返，也可一键在新标签页展开并自动带入当前内容。
- **零延迟命令面板（`Cmd/Ctrl+K`）**：随时快速搜索切换工具，粘贴时间戳、JSON、JWT、Crontab、颜色值、图片 Data URI 时自动智能识别并置顶推荐对应工具。
- **Web Worker 异步加速**：超大 JSON 格式化与对比、正则测试、代码美化、表格转换均在独立 Worker 中完成，主线程零卡顿；内置 18 位以上大整数（Snowflake ID）无损处理。
- **三模式语言与双主题切换**：一键切换 English / 简体中文 / 英中双语（英文主显），支持浅色、深色与跟随系统主题。
- **隐私优先、极简权限**：零遥测、零追踪、零远程代码、零默认全站权限；网页 JSON 自动美化、API 跨域调试与脚本管理均为按需手动授权。

### 内置 24 个工具

**开发与代码**
- **JSON 格式化**：美化、压缩、键排序、转义/反转义、18+ 位 BigInt 无损、虚拟化树形视图与 JSONPath、可选 Shadow DOM 网页 JSON 自动美化。
- **JSON 对比**：基于 Worker 的结构化差异对比、键排序比对与差异过滤。
- **正则测试**：实时高亮匹配、分组提取、批量替换及 ReDoS 超时保护。
- **代码美化**：本地格式化与压缩 JS / TS / CSS / HTML / JSON / SQL。
- **接口调试**：支持 REST 与 WebSocket 调试、本地历史记录及按需 CORS 授权。
- **工具管理**：自定义启用/禁用工具、管理收藏、导入导出配置与查看可选权限。

**编解码、时间与标识**
- **编解码**：本地 JWT 解析、Base64、URL、Unicode、HTML 实体、MD5/SHA 哈希、Gzip、Hex 与 Cookie 解析。
- **时间戳转换**：Unix 秒/毫秒/微秒、Windows FILETIME、ISO 8601、多时区对照、时间加减与多语言代码片段。
- **进制与颜色**：2–36 进制 BigInt 无损互转、HEX / RGB / HSL / OKLCH 互转与 WCAG 对比度检测。
- **ID 与密码**：UUID v4/v7、NanoID、Snowflake 位段反解析与高熵随机密码生成。
- **定时表达式 Crontab**：5/6 位表达式解析、中英文语义解释与未来执行时间推演。

**页面、媒体与视觉**
- **长截屏**：可视区域截图、Offscreen Canvas 本地整页滚动拼接与标注导出。
- **取色器**：原生 `EyeDropper` 吸管取色与标签页放大镜兜底、历史色板记录。
- **页面标尺**：按需注入 Shadow DOM 网页标尺，实时测量元素盒模型与间距。
- **二维码与条形码**：离线二维码生成/解码与条形码生成。
- **图片 Base64**：图片与 Base64 双向互转、体积预估与下载。
- **SVG 转换**：经 DOMPurify 安全清洗后预览并导出 PNG / JPG / WebP。
- **性能监控**：一键采集当前页 Core Web Vitals、加载瀑布图与资源耗时。
- **图表与海报**：纯本地 SVG 图表、思维导图与海报生成导出。

**数据、笔记与 AI**
- **表格转换**：Excel（`.xlsx`）/ CSV 本地转换为 JSON、SQL 或 TypeScript 接口。
- **测试数据**：批量生成中英文模拟测试数据并导出 JSON / CSV / SQL。
- **Markdown 笔记**：本地 IndexedDB 持久化便签与 HTML 转 Markdown。
- **网页油猴**：基于 MV3 官方 `chrome.userScripts` 可选权限管理脚本（零 `eval`）。
- **AI 助手（BYOK 自带密钥）**：浏览器直连您自配的 OpenAI 兼容接口或本地 Ollama，API Key 仅保存在本地 `chrome.storage.local`，不经任何中转服务器。

### 快捷键

- `Alt+Shift+S`：打开小锦囊侧边栏
- `Cmd/Ctrl+K`：呼出命令面板 / 智能粘贴识别
