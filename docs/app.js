/* TinySide Documentation Site Interactive Logic (Zero external dependencies, no innerHTML) */

const CATEGORY_COLORS = {
  dev: 'var(--cat-dev)',
  encode: 'var(--cat-encode)',
  time: 'var(--cat-time)',
  page: 'var(--cat-page)',
  media: 'var(--cat-media)',
  data: 'var(--cat-data)',
  ai: 'var(--cat-ai)',
};

const TOOLS = [
  // Dev (6)
  {
    id: 'json-format',
    cat: 'dev',
    mode: 'sidepanel',
    worker: true,
    optionalPerm: false,
    zh: {
      name: 'JSON 格式化',
      desc: '格式化、压缩、键排序、转义/反转义、18+ 位 BigInt 无损往返、虚拟化树形视图、JSONPath 与可选网页 JSON 自动美化。',
    },
    en: {
      name: 'JSON Formatter',
      desc: 'Format, minify, sort keys, escape/unescape, 18+ digit lossless BigInt, virtualized tree view, JSONPath, and optional Web JSON Auto-Beautify.',
    },
  },
  {
    id: 'json-diff',
    cat: 'dev',
    mode: 'workspace',
    worker: true,
    optionalPerm: false,
    zh: {
      name: 'JSON 对比',
      desc: '结构化 JSON 差异对比，支持键排序忽略顺序差异、按新增/修改/删除过滤与快速定位。',
    },
    en: {
      name: 'JSON Diff',
      desc: 'Structural JSON diffing in a Worker with key-sorted comparison and change-type filtering.',
    },
  },
  {
    id: 'regexp-tester',
    cat: 'dev',
    mode: 'sidepanel',
    worker: true,
    optionalPerm: false,
    zh: {
      name: '正则测试',
      desc: '实时高亮匹配、命名捕获组提取、批量替换与常用模板，内置 1500ms ReDoS 超时保护。',
    },
    en: {
      name: 'RegExp Tester',
      desc: 'Live highlight matching, named capture group extraction, batch replace, templates, and 1500ms ReDoS guard.',
    },
  },
  {
    id: 'api-client',
    cat: 'dev',
    mode: 'workspace',
    worker: false,
    optionalPerm: true,
    zh: {
      name: '接口调试',
      desc: 'HTTP REST 与 WebSocket 调试工具，支持 Dexie 本地历史记录与按需申请 CORS 可选权限。',
    },
    en: {
      name: 'API Client',
      desc: 'HTTP REST & WebSocket client with local Dexie request history and on-demand optional CORS permissions.',
    },
  },
  {
    id: 'code-formatter',
    cat: 'dev',
    mode: 'workspace',
    worker: true,
    optionalPerm: false,
    zh: {
      name: '代码美化',
      desc: '内置 Prettier Standalone 与 sql-formatter（Worker 懒加载），支持 JS / TS / CSS / HTML / JSON / SQL。',
    },
    en: {
      name: 'Code Formatter',
      desc: 'Prettier Standalone + sql-formatter lazy-loaded in a Worker for JS, TS, CSS, HTML, JSON, and SQL.',
    },
  },
  {
    id: 'tool-manager',
    cat: 'dev',
    mode: 'workspace',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '工具管理',
      desc: '自由启用/禁用 24 款工具、星标收藏、Zod 校验配置导入导出与可选权限集中审计回收。',
    },
    en: {
      name: 'Tool Manager',
      desc: 'Enable/disable any of the 24 tools, pin favorites, import/export Zod-validated config, and manage optional permissions.',
    },
  },

  // Encode (3)
  {
    id: 'en-decode',
    cat: 'encode',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '编解码',
      desc: '本地 JWT 解析、Base64、URL、Unicode、HTML 实体、MD5/SHA 哈希、Gzip（CompressionStream）、Hex 与 Cookie 解析。',
    },
    en: {
      name: 'Encode / Decode',
      desc: 'Local JWT decode, Base64, URL, Unicode, HTML entities, MD5/SHA hashes, native Gzip, Hex, and Cookie parser.',
    },
  },
  {
    id: 'radix-color',
    cat: 'encode',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '进制与颜色',
      desc: 'BigInt 2–36 进制无损互转；HEX / RGB / HSL / OKLCH 颜色换算与 WCAG AA/AAA 对比度预览。',
    },
    en: {
      name: 'Radix & Color',
      desc: 'Lossless BigInt base 2–36 conversion plus HEX, RGB, HSL, OKLCH conversion and WCAG contrast checks.',
    },
  },
  {
    id: 'id-password',
    cat: 'encode',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: 'ID 与密码',
      desc: '批量生成 UUID v4/v7、NanoID、Snowflake 位段反解析，以及基于 CSPRNG 的高熵随机密码。',
    },
    en: {
      name: 'ID & Password',
      desc: 'Generate UUID v4/v7, NanoID, decode Snowflake bitfields, and create high-entropy CSPRNG passwords.',
    },
  },

  // Time (2)
  {
    id: 'datetime-calc',
    cat: 'time',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '时间戳转换',
      desc: 'Unix 秒/毫秒/微秒、Windows FILETIME、ISO 8601、多时区对照、时间加减与 JS/Python/Go/Java 代码生成。',
    },
    en: {
      name: 'Timestamp Converter',
      desc: 'Unix s/ms/µs, Windows FILETIME, ISO 8601, multi-timezone tables, date arithmetic, and code snippets.',
    },
  },
  {
    id: 'crontab',
    cat: 'time',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '定时表达式 Crontab',
      desc: '支持 5/6 位 Cron 表达式解析、中英文自然语言语义解释与未来多次执行时间推演。',
    },
    en: {
      name: 'Crontab',
      desc: 'Parse 5/6-field Cron expressions with human-readable Chinese/English explanations and upcoming run schedules.',
    },
  },

  // Page (5)
  {
    id: 'page-capture',
    cat: 'page',
    mode: 'workspace',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '长截屏',
      desc: '当前可视区域截图、Offscreen Canvas 本地整页滚动拼接、内置标注画布与高清导出。',
    },
    en: {
      name: 'Page Capture',
      desc: 'Visible viewport capture, Offscreen Canvas full-page scroll stitching, annotation canvas, and PNG export.',
    },
  },
  {
    id: 'color-picker',
    cat: 'page',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '取色器',
      desc: '优先调用浏览器原生 EyeDropper 吸管，自动提供标签页截图放大镜兜底与历史色板。',
    },
    en: {
      name: 'Color Picker',
      desc: 'Native EyeDropper API with tab-screenshot magnifier fallback and persistent color history.',
    },
  },
  {
    id: 'page-ruler',
    cat: 'page',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '页面标尺',
      desc: '运行时 Shadow DOM 按需注入网页标尺，实时测量元素尺寸、边距盒模型与像素单位换算。',
    },
    en: {
      name: 'Page Ruler',
      desc: 'On-demand Shadow DOM page ruler overlay to inspect element dimensions, spacing, and unit conversions.',
    },
  },
  {
    id: 'perf-monitor',
    cat: 'page',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '性能监控',
      desc: '一键采集当前标签页 Core Web Vitals、Navigation 阶段耗时与资源加载瀑布图。',
    },
    en: {
      name: 'Perf Monitor',
      desc: 'Inspect Core Web Vitals, Navigation Timing phases, and resource waterfall of the active tab.',
    },
  },
  {
    id: 'page-monkey',
    cat: 'page',
    mode: 'workspace',
    worker: false,
    optionalPerm: true,
    zh: {
      name: '网页油猴',
      desc: '基于官方 MV3 chrome.userScripts 可选权限管理页面增强脚本，全程零 eval 合规运行。',
    },
    en: {
      name: 'Page Monkey',
      desc: 'Manage custom userscripts via the official MV3 chrome.userScripts optional permission (zero eval).',
    },
  },

  // Media (4)
  {
    id: 'qrcode-barcode',
    cat: 'media',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '二维码与条形码',
      desc: '离线二维码生成（自定义容错与配色）、本地上传图片识别解码与多制式条形码生成。',
    },
    en: {
      name: 'QR & Barcode',
      desc: 'Offline QR code generation with custom colors/ECC, local image QR decoding, and barcode rendering.',
    },
  },
  {
    id: 'image-base64',
    cat: 'media',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '图片 Base64',
      desc: '拖拽/粘贴图片与 Base64 Data URI 双向互转，实时预估体积并支持解码下载。',
    },
    en: {
      name: 'Image Base64',
      desc: 'Convert between image files/clipboard and Base64 Data URIs with size estimation and download.',
    },
  },
  {
    id: 'svg-converter',
    cat: 'media',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: 'SVG 转换',
      desc: '经 DOMPurify XSS 安全清洗后预览，支持自定义倍率与背景导出 PNG / JPG / WebP。',
    },
    en: {
      name: 'SVG Converter',
      desc: 'Sanitize SVG via DOMPurify, preview safely, and export scaled PNG, JPG, or WebP images.',
    },
  },
  {
    id: 'visual-studio',
    cat: 'media',
    mode: 'workspace',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '图表与海报',
      desc: '纯本地 SVG 数据图表、思维导图与分享海报生成导出，零外部依赖。',
    },
    en: {
      name: 'Visual Studio',
      desc: 'Local pure-SVG charts, mind maps, and shareable posters with instant SVG/PNG export.',
    },
  },

  // Data (3)
  {
    id: 'sheet-converter',
    cat: 'data',
    mode: 'workspace',
    worker: true,
    optionalPerm: false,
    zh: {
      name: '表格转换',
      desc: '基于 Worker 离线将 Excel（.xlsx）或 CSV 转为 JSON、SQL INSERT 或 TypeScript Interface。',
    },
    en: {
      name: 'Sheet Converter',
      desc: 'Convert Excel (.xlsx) and CSV files in a Worker to JSON, SQL INSERT statements, or TypeScript interfaces.',
    },
  },
  {
    id: 'data-mock',
    cat: 'data',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: '测试数据',
      desc: '批量生成中英文模拟测试数据（含合法校验位模拟身份证号），一键导出 JSON / CSV / SQL。',
    },
    en: {
      name: 'Data Mock',
      desc: 'Generate realistic Chinese & English mock datasets (including checksum-valid mock IDs) in JSON, CSV, or SQL.',
    },
  },
  {
    id: 'markdown-notes',
    cat: 'data',
    mode: 'workspace',
    worker: false,
    optionalPerm: false,
    zh: {
      name: 'Markdown 笔记',
      desc: '基于 IndexedDB 的本地持久化便签，内置安全渲染预览与 HTML 转 Markdown（Turndown）。',
    },
    en: {
      name: 'Markdown Notes',
      desc: 'Local IndexedDB Markdown notebook with DOMPurify-sanitized preview and HTML-to-Markdown conversion.',
    },
  },

  // AI (1)
  {
    id: 'ai-assistant',
    cat: 'ai',
    mode: 'sidepanel',
    worker: false,
    optionalPerm: false,
    zh: {
      name: 'AI 助手（BYOK）',
      desc: '自带密钥流式 SSE 对话，支持 OpenAI 兼容接口与本地 Ollama，Key 仅存于本机 chrome.storage.local。',
    },
    en: {
      name: 'AI Assistant (BYOK)',
      desc: 'Streaming SSE chat directly to your OpenAI-compatible API or local Ollama; key stays in local storage only.',
    },
  },
];

const state = {
  lang: 'zh',
  theme: 'light',
  activeCat: 'all',
  query: '',
};

function getInitialLang() {
  const params = new URLSearchParams(window.location.search);
  const urlLang = params.get('lang');
  if (urlLang === 'en' || urlLang === 'zh') return urlLang;
  try {
    const saved = localStorage.getItem('tinyside-docs-lang');
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    // ignore storage errors
  }
  return 'zh';
}

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('tinyside-docs-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  const sun = document.getElementById('theme-icon-sun');
  const moon = document.getElementById('theme-icon-moon');
  if (sun && moon) {
    sun.toggleAttribute('hidden', theme !== 'dark');
    moon.toggleAttribute('hidden', theme === 'dark');
  }
  try {
    localStorage.setItem('tinyside-docs-theme', theme);
  } catch {
    // ignore storage errors
  }
}

function applyLang(lang) {
  state.lang = lang;
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title =
    lang === 'en'
      ? 'TinySide — All-in-One Side Panel Toolbox Documentation'
      : 'TinySide 小锦囊 — 浏览器侧边栏全能效率工具箱使用文档';

  const langLabel = document.getElementById('lang-label');
  if (langLabel) {
    langLabel.textContent = lang === 'en' ? '中文' : 'EN';
  }

  const nodes = document.querySelectorAll('[data-zh][data-en]');
  for (const el of nodes) {
    const val = el.getAttribute(lang === 'en' ? 'data-en' : 'data-zh');
    if (val !== null) {
      el.textContent = val;
    }
  }

  const searchInput = document.getElementById('tool-search');
  if (searchInput) {
    searchInput.placeholder =
      lang === 'en'
        ? 'Filter tools by name, ID, or capability (e.g. JWT, SQL)...'
        : '搜索工具名、ID 或功能（如 JWT、SQL）…';
  }

  renderToolDirectory();

  try {
    localStorage.setItem('tinyside-docs-lang', lang);
  } catch {
    // ignore storage errors
  }
}

function renderToolDirectory() {
  const container = document.getElementById('tool-directory');
  if (!container) return;

  const q = state.query.trim().toLowerCase();
  const filtered = TOOLS.filter((tool) => {
    if (state.activeCat !== 'all' && tool.cat !== state.activeCat) return false;
    if (!q) return true;
    const hay = [
      tool.id,
      tool.cat,
      tool.zh.name,
      tool.zh.desc,
      tool.en.name,
      tool.en.desc,
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  container.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'tool-empty';
    empty.textContent =
      state.lang === 'en'
        ? 'No tools match your search. Try another keyword like JSON, JWT, or QR.'
        : '没有匹配的工具，试试搜索 JSON、JWT、二维码或清空筛选。';
    container.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  for (const tool of filtered) {
    const copy = state.lang === 'en' ? tool.en : tool.zh;

    const row = document.createElement('div');
    row.className = 'tool-row';

    // Col 1: Dot + Name + ID
    const nameCol = document.createElement('div');
    nameCol.className = 'tool-name-col';

    const dot = document.createElement('span');
    dot.className = 'cat-dot';
    dot.style.background = CATEGORY_COLORS[tool.cat];

    const titleWrap = document.createElement('div');
    const titleEl = document.createElement('div');
    titleEl.className = 'tool-name';
    titleEl.textContent = copy.name;

    const idEl = document.createElement('span');
    idEl.className = 'tool-id-sub';
    idEl.textContent = tool.id;

    titleWrap.appendChild(titleEl);
    titleWrap.appendChild(idEl);
    nameCol.appendChild(dot);
    nameCol.appendChild(titleWrap);

    // Col 2: Description
    const descCol = document.createElement('div');
    descCol.className = 'tool-desc-col';
    descCol.textContent = copy.desc;

    // Col 3: Badges
    const badgesCol = document.createElement('div');
    badgesCol.className = 'tool-badges-col';

    const modeBadge = document.createElement('span');
    modeBadge.className = 'mini-badge';
    if (tool.mode === 'sidepanel') {
      modeBadge.textContent = state.lang === 'en' ? 'Side Panel' : '侧边栏优先';
    } else {
      modeBadge.textContent = state.lang === 'en' ? 'Workspace' : '工作台优先';
    }
    badgesCol.appendChild(modeBadge);

    if (tool.worker) {
      const workerBadge = document.createElement('span');
      workerBadge.className = 'mini-badge worker';
      workerBadge.textContent = 'Worker';
      badgesCol.appendChild(workerBadge);
    }

    if (tool.optionalPerm) {
      const permBadge = document.createElement('span');
      permBadge.className = 'mini-badge';
      permBadge.textContent = state.lang === 'en' ? 'Opt-in Perm' : '按需授权';
      badgesCol.appendChild(permBadge);
    }

    row.appendChild(nameCol);
    row.appendChild(descCol);
    row.appendChild(badgesCol);
    frag.appendChild(row);
  }

  container.appendChild(frag);
}

function setupTabs(btnSelector, panelSelector, attrName) {
  const buttons = document.querySelectorAll(btnSelector);
  const panels = document.querySelectorAll(panelSelector);
  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute(`data-${attrName}-target`);
      for (const b of buttons) {
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      }
      for (const p of panels) {
        p.classList.toggle('active', p.getAttribute(`data-${attrName}-panel`) === target);
      }
    });
  }
}

function setupLightbox() {
  const modal = document.getElementById('lightbox');
  const imgEl = document.getElementById('lightbox-img');
  const captionEl = document.getElementById('lightbox-caption');
  const closeBtn = document.getElementById('lightbox-close');
  if (!modal || !imgEl || !captionEl || !closeBtn) return;

  let lastFocus = null;

  const open = (trigger) => {
    const src = trigger.getAttribute('data-lightbox-src');
    const caption =
      trigger.getAttribute(state.lang === 'en' ? 'data-lightbox-en' : 'data-lightbox-zh') || '';
    if (!src) return;
    lastFocus = document.activeElement;
    imgEl.src = src;
    imgEl.alt = caption;
    captionEl.textContent = caption;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    closeBtn.focus();
  };

  const close = () => {
    if (!modal.classList.contains('open')) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    if (lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    }
  };

  for (const trigger of document.querySelectorAll('[data-lightbox-src]')) {
    trigger.addEventListener('click', () => open(trigger));
  }

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}

function setupCopyButtons() {
  for (const btn of document.querySelectorAll('[data-copy-target]')) {
    btn.addEventListener('click', async () => {
      const targetId = btn.getAttribute('data-copy-target');
      const targetEl = targetId ? document.getElementById(targetId) : null;
      if (!targetEl) return;
      const text = targetEl.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
        btn.classList.add('copied');
        btn.textContent = state.lang === 'en' ? 'Copied' : '已复制';
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.textContent = state.lang === 'en' ? 'Copy' : '复制命令';
        }, 1600);
      } catch {
        // fallback no-op
      }
    });
  }
}

function setupScrollSpy() {
  const sections = document.querySelectorAll('main > section[id]');
  const tocLinks = document.querySelectorAll('[data-toc]');
  if (!sections.length || !tocLinks.length || !('IntersectionObserver' in window)) return;

  const setActive = (id) => {
    for (const link of tocLinks) {
      link.classList.toggle('active', link.getAttribute('data-toc') === id);
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]?.target?.id) {
        setActive(visible[0].target.id);
      }
    },
    { rootMargin: '-80px 0px -65% 0px', threshold: 0 },
  );

  for (const section of sections) {
    observer.observe(section);
  }
}

function init() {
  applyTheme(getInitialTheme());
  applyLang(getInitialLang());

  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });
  }

  const langBtn = document.getElementById('lang-toggle');
  if (langBtn) {
    langBtn.addEventListener('click', () => {
      applyLang(state.lang === 'en' ? 'zh' : 'en');
    });
  }

  setupTabs('[data-stage-target]', '[data-stage-panel]', 'stage');
  setupTabs('[data-install-target]', '[data-install-panel]', 'install');

  const filterButtons = document.querySelectorAll('#cat-filters [data-cat]');
  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      state.activeCat = btn.getAttribute('data-cat') || 'all';
      for (const b of filterButtons) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      renderToolDirectory();
    });
  }

  const searchInput = document.getElementById('tool-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.query = e.target.value || '';
      renderToolDirectory();
    });
  }

  setupLightbox();
  setupCopyButtons();
  setupScrollSpy();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
