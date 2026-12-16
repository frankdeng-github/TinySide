/* TinySide 5-Language Documentation Interactive Logic (Zero external dependencies, no innerHTML) */

const I18N = window.TINYSIDE_DOCS_I18N;
const VALID_LANGS = I18N.LANGS;

const CATEGORY_COLORS = {
  dev: 'var(--cat-dev)',
  encode: 'var(--cat-encode)',
  time: 'var(--cat-time)',
  page: 'var(--cat-page)',
  media: 'var(--cat-media)',
  data: 'var(--cat-data)',
  ai: 'var(--cat-ai)',
};

const state = {
  lang: 'en',
  theme: 'light',
  activeCat: 'all',
  query: '',
};

function normalizeLang(raw) {
  if (!raw) return null;
  const low = String(raw).trim().toLowerCase();
  if (low === 'en' || low.startsWith('en-')) return 'en';
  if (low === 'zh-tw' || low === 'zh-hk' || low === 'zh-hant') return 'zh-TW';
  if (low === 'zh' || low === 'zh-cn' || low === 'zh-hans' || low === 'zh-en') return 'zh-CN';
  if (low === 'ja' || low.startsWith('ja-')) return 'ja';
  if (low === 'ko' || low.startsWith('ko-')) return 'ko';
  return null;
}

function getInitialLang() {
  const params = new URLSearchParams(window.location.search);
  const urlLang = normalizeLang(params.get('lang'));
  if (urlLang && VALID_LANGS.includes(urlLang)) return urlLang;
  try {
    const saved = normalizeLang(localStorage.getItem('tinyside-docs-lang'));
    if (saved && VALID_LANGS.includes(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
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

function getDict(lang) {
  return I18N.UI[lang] || I18N.UI.en;
}

function applyLang(lang, { syncUrl = false } = {}) {
  const resolved = VALID_LANGS.includes(lang) ? lang : 'en';
  state.lang = resolved;
  const dict = getDict(resolved);

  document.documentElement.lang = I18N.HTML_LANG[resolved] || 'en';
  document.title = dict.pageTitle;

  for (const btn of document.querySelectorAll('#lang-switcher [data-lang]')) {
    const isActive = btn.getAttribute('data-lang') === resolved;
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  }

  const selectEl = document.getElementById('lang-select');
  if (selectEl && selectEl.value !== resolved) {
    selectEl.value = resolved;
  }

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    if (key && Object.prototype.hasOwnProperty.call(dict, key)) {
      el.textContent = dict[key];
    }
  }

  const searchInput = document.getElementById('tool-search');
  if (searchInput) {
    searchInput.placeholder = dict.searchPlaceholder;
  }

  renderToolDirectory();

  try {
    localStorage.setItem('tinyside-docs-lang', resolved);
  } catch {
    // ignore storage errors
  }

  if (syncUrl && window.history && typeof window.history.replaceState === 'function') {
    const params = new URLSearchParams(window.location.search);
    if (resolved === 'en') {
      params.delete('lang');
    } else {
      params.set('lang', resolved);
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }
}

function renderToolDirectory() {
  const container = document.getElementById('tool-directory');
  if (!container) return;

  const dict = getDict(state.lang);
  const q = state.query.trim().toLowerCase();
  const filtered = I18N.TOOLS.filter((tool) => {
    if (state.activeCat !== 'all' && tool.cat !== state.activeCat) return false;
    if (!q) return true;
    const hayParts = [tool.id, tool.cat];
    for (const code of VALID_LANGS) {
      if (tool[code]) {
        hayParts.push(tool[code].name, tool[code].desc);
      }
    }
    return hayParts.join(' ').toLowerCase().includes(q);
  });

  container.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'tool-empty';
    empty.textContent = dict.searchEmpty;
    container.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  for (const tool of filtered) {
    const copy = tool[state.lang] || tool.en;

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

    if (tool.isNew) {
      const newBadge = document.createElement('span');
      newBadge.className = 'mini-badge new';
      newBadge.textContent = dict.badgeNew;
      badgesCol.appendChild(newBadge);
    }

    const modeBadge = document.createElement('span');
    modeBadge.className = 'mini-badge';
    modeBadge.textContent = tool.mode === 'sidepanel' ? dict.badgeSidepanel : dict.badgeWorkspace;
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
      permBadge.textContent = dict.badgeOptPerm;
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
    const key = trigger.getAttribute('data-lightbox-key');
    const dict = getDict(state.lang);
    const caption = (key && dict[key]) || '';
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
      const dict = getDict(state.lang);
      try {
        await navigator.clipboard.writeText(text);
        btn.classList.add('copied');
        btn.textContent = dict.copiedCmd;
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.textContent = getDict(state.lang).copyCmd;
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

  for (const btn of document.querySelectorAll('#lang-switcher [data-lang]')) {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-lang');
      if (next) applyLang(next, { syncUrl: true });
    });
  }

  const selectEl = document.getElementById('lang-select');
  if (selectEl) {
    selectEl.addEventListener('change', (e) => {
      applyLang(e.target.value, { syncUrl: true });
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
