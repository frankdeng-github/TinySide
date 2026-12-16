/**
 * Generate pixel-exact Chrome Web Store & Microsoft Edge Add-ons graphic assets
 * and assemble the store release bundle under outputs/store-release-<version>/.
 *
 * Prerequisites:
 *   pnpm build && pnpm build:edge && pnpm zip && pnpm zip:edge
 *
 * Usage:
 *   pnpm store:assets
 *   # or with custom Playwright browser cache:
 *   PLAYWRIGHT_BROWSERS_PATH=/path/to/ms-playwright node scripts/gen-store-assets.mjs
 */
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { chromium } from '@playwright/test';
import { Resvg } from '@resvg/resvg-js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf-8'));
const VERSION = pkg.version;
const EXT_DIR = path.join(ROOT, '.output/chrome-mv3');
const OUT_DIR = path.join(ROOT, `outputs/store-release-${VERSION}`);
const ASSETS_DIR = path.join(OUT_DIR, 'assets');

function pngDataUri(buf) {
  return `data:image/png;base64,${buf.toString('base64')}`;
}

function readPngMeta(filePath) {
  const buf = readFileSync(filePath);
  const sig = buf.subarray(0, 8).toString('hex');
  if (sig !== '89504e470d0a1a0a') {
    throw new Error(`Invalid PNG header in ${filePath}`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    colorType: buf[25],
  };
}

function assertPngSize(filePath, expectedWidth, expectedHeight, { requireOpaque = false } = {}) {
  const { width, height, colorType } = readPngMeta(filePath);
  if (width !== expectedWidth || height !== expectedHeight) {
    throw new Error(
      `Dimension mismatch for ${path.basename(filePath)}: expected ${expectedWidth}x${expectedHeight}, got ${width}x${height}`,
    );
  }
  if (requireOpaque && colorType !== 2) {
    throw new Error(
      `Expected 24-bit opaque RGB PNG (colorType 2) for ${path.basename(filePath)}, got colorType ${colorType}`,
    );
  }
  console.log(`✓ ${path.relative(ROOT, filePath)} (${width}×${height})`);
}

function resolveChromiumExecutable() {
  const envPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (envPath && existsSync(envPath)) {
    return envPath;
  }
  const defaultPath = chromium.executablePath();
  if (defaultPath && existsSync(defaultPath)) {
    return defaultPath;
  }
  const cacheDir =
    process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache/ms-playwright');
  if (!existsSync(cacheDir)) {
    return undefined;
  }
  const candidates = readdirSync(cacheDir)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  for (const dir of candidates) {
    for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
      const candidate = path.join(cacheDir, dir, sub);
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return undefined;
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

const FULL_DEFAULT_SETTINGS = {
  theme: 'light',
  locale: 'en',
  iconAction: 'popup',
  favorites: ['json-format', 'datetime-calc'],
  disabledTools: [],
  lastToolId: 'json-format',
  jsonAutoView: { enabled: false, origins: [] },
  datetime: {
    timezone: 'auto',
    pinnedTimezones: ['UTC', 'Asia/Shanghai', 'America/New_York', 'Europe/London', 'Asia/Tokyo'],
    defaultUnit: 'ms',
  },
};

async function setExtensionSettings(page, patch) {
  await page.evaluate(
    async ({ defaults, nextPatch }) => {
      const extChrome = globalThis.chrome;
      const res = await extChrome.storage.sync.get('settings');
      const prev = res && typeof res.settings === 'object' && res.settings ? res.settings : {};
      await extChrome.storage.sync.set({
        settings: { ...defaults, ...prev, ...nextPatch },
      });
    },
    { defaults: FULL_DEFAULT_SETTINGS, nextPatch: patch },
  );
}

async function waitTwoFrames(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(resolve)),
      ),
  );
}

function buildShowcaseHtml({
  width,
  height,
  theme = 'light',
  eyebrow,
  title,
  subtitle,
  pills = [],
  frames = [],
}) {
  const isDark = theme === 'dark';
  const bg = isDark ? '#141413' : '#F6F5F2';
  const gridColor = isDark ? 'rgba(236,236,234,0.045)' : 'rgba(28,28,26,0.05)';
  const fg = isDark ? '#ECECEA' : '#1C1C1A';
  const muted = isDark ? '#A3A29D' : '#5F5E5A';
  const accent = isDark ? '#2DD4BF' : '#0F766E';
  const accentSoft = isDark ? 'rgba(45,212,191,0.12)' : '#E6F2F0';
  const border = isDark ? 'rgba(236,236,234,0.11)' : 'rgba(28,28,26,0.10)';
  const pillBg = isDark ? '#1E1E1C' : '#FFFFFF';

  const frameHtml = frames
    .map(
      (f) => `
      <figure class="frame" style="width:${f.displayWidth}px;">
        <div class="frame-chrome">
          <span class="dots"><i></i><i></i><i></i></span>
          <span class="frame-caption">${f.caption}</span>
        </div>
        <img src="${f.src}" alt="${f.caption}" style="width:100%;display:block;" />
      </figure>`,
    )
    .join('\n');

  const pillHtml = pills.map((p) => `<span class="pill">${p}</span>`).join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${width}px;
    height: ${height}px;
    overflow: hidden;
    background-color: ${bg};
    background-image: radial-gradient(${gridColor} 1px, transparent 1px);
    background-size: 20px 20px;
    color: ${fg};
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    width: 100%;
    height: 100%;
    padding: 36px 48px 0;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
  }
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: ${accent};
    background: ${accentSoft};
    padding: 4px 10px;
    border-radius: 6px;
    margin-bottom: 10px;
  }
  h1 {
    font-size: 32px;
    line-height: 1.15;
    font-weight: 700;
    letter-spacing: -0.025em;
    margin-bottom: 6px;
  }
  .subtitle {
    font-size: 15px;
    color: ${muted};
    line-height: 1.45;
  }
  .pills {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    flex-shrink: 0;
  }
  .pill {
    font-size: 12px;
    font-weight: 500;
    color: ${muted};
    background: ${pillBg};
    border: 1px solid ${border};
    padding: 5px 10px;
    border-radius: 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .frames {
    flex: 1;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    gap: 32px;
    min-height: 0;
  }
  .frame {
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid ${border};
    background: ${pillBg};
    box-shadow: 0 18px 42px rgba(0, 0, 0, ${isDark ? '0.45' : '0.11'}), 0 2px 6px rgba(0, 0, 0, 0.05);
  }
  .frame-chrome {
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px;
    border-bottom: 1px solid ${border};
    background: ${isDark ? '#1A1A18' : '#FAFAF9'};
  }
  .dots {
    display: flex;
    gap: 5px;
  }
  .dots i {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: ${isDark ? 'rgba(236,236,234,0.18)' : 'rgba(28,28,26,0.14)'};
    display: block;
  }
  .frame-caption {
    font-size: 11px;
    font-weight: 600;
    color: ${muted};
    letter-spacing: 0.01em;
  }
</style>
</head>
<body>
  <div class="stage">
    <header class="header">
      <div>
        <div class="eyebrow">${eyebrow}</div>
        <h1>${title}</h1>
        <p class="subtitle">${subtitle}</p>
      </div>
      <div class="pills">${pillHtml}</div>
    </header>
    <div class="frames">${frameHtml}</div>
  </div>
</body>
</html>`;
}

// Bold geometric icons tuned for crisp readability even at ~170x110 CWS search thumbnail scale
const PROMO_ICONS = {
  json: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/></svg>`,
  capture: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2"/><path d="M4 16v2a2 2 0 0 0 2 2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M16 20h2a2 2 0 0 0 2-2v-2"/><circle cx="12" cy="12" r="3.4"/></svg>`,
  pipette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.8 3.2a2.7 2.7 0 0 1 3.8 0l1.2 1.2a2.7 2.7 0 0 1 0 3.8l-2.3 2.3-5-5 2.3-2.3Z" fill="currentColor" stroke="none"/><path d="m11.8 6.4 5.8 5.8" stroke-width="2.6"/><path d="m13.2 7.8-7.4 7.4a2 2 0 0 0-.55 1.05l-.65 3.15 3.15-.65a2 2 0 0 0 1.05-.55l7.4-7.4"/><circle cx="4.2" cy="20.6" r="1.35" fill="currentColor" stroke="none"/></svg>`,
  qr: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="3.2" height="3.2" rx="0.6" fill="currentColor" stroke="none"/><rect x="18.2" y="18.2" width="3.2" height="3.2" rx="0.6" fill="currentColor" stroke="none"/><rect x="18.5" y="14" width="2.5" height="2.5" rx="0.5" fill="currentColor" stroke="none"/><rect x="14" y="18.5" width="2.5" height="2.5" rx="0.5" fill="currentColor" stroke="none"/></svg>`,
  ai: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11.4 2.2 13.7 9.5 21 11.8l-7.3 2.3-2.3 7.3-2.3-7.3-7.3-2.3 7.3-2.3 2.3-7.3Z"/><path d="M19.2 3.2l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/></svg>`,
  pdf: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>`,
};

function buildSmallPromoHtml(iconUri) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 440px;
    height: 280px;
    overflow: hidden;
    font-family: 'Inter Display', 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
    -webkit-font-smoothing: antialiased;
    background:
      radial-gradient(280px 250px at 84% 24%, rgba(153, 246, 228, 0.42), transparent 64%),
      radial-gradient(230px 220px at 10% 94%, rgba(4, 58, 54, 0.62), transparent 68%),
      radial-gradient(190px 150px at 14% 8%, rgba(45, 212, 191, 0.24), transparent 72%),
      linear-gradient(128deg, #0A675F 0%, #0E8B7E 50%, #12AD9D 100%);
    color: #FFFFFF;
    position: relative;
  }
  .ring1 {
    position: absolute;
    width: 344px;
    height: 344px;
    border-radius: 50%;
    border: 1.5px solid rgba(255, 255, 255, 0.15);
    right: -74px;
    top: -54px;
    pointer-events: none;
  }
  .ring2 {
    position: absolute;
    width: 244px;
    height: 244px;
    border-radius: 50%;
    border: 1.5px solid rgba(255, 255, 255, 0.12);
    right: -24px;
    top: -4px;
    pointer-events: none;
  }
  .dots-accent {
    position: absolute;
    left: 0;
    top: 0;
    width: 220px;
    height: 280px;
    background-image: radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px);
    background-size: 16px 16px;
    mask-image: radial-gradient(ellipse 85% 75% at 22% 52%, black 15%, transparent 100%);
    pointer-events: none;
  }
  .left {
    position: absolute;
    left: 22px;
    top: 22px;
    bottom: 22px;
    width: 174px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    z-index: 3;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    align-self: flex-start;
  }
  .brand img {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    box-shadow:
      0 5px 14px rgba(4, 42, 39, 0.38),
      0 0 0 1.5px rgba(255, 255, 255, 0.58);
  }
  .brand-name {
    font-size: 17px;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #FFFFFF;
    text-shadow: 0 2px 8px rgba(4, 42, 39, 0.26);
  }
  .hero {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .big-row {
    display: flex;
    align-items: baseline;
    gap: 5px;
  }
  .num {
    font-size: 56px;
    font-weight: 900;
    line-height: 0.88;
    letter-spacing: -0.055em;
    color: #FFFFFF;
    text-shadow: 0 6px 20px rgba(4, 42, 39, 0.32);
  }
  .tools-word {
    font-size: 22px;
    font-weight: 900;
    letter-spacing: -0.03em;
    color: #CCFBF1;
    text-shadow: 0 2px 10px rgba(4, 42, 39, 0.22);
  }
  .sub {
    font-size: 21px;
    font-weight: 800;
    line-height: 1.1;
    letter-spacing: -0.028em;
    color: #FFFFFF;
    text-shadow: 0 2px 10px rgba(4, 42, 39, 0.22);
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .kbd {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 13px;
    font-weight: 800;
    color: #0B5E57;
    background: #FFFFFF;
    padding: 4px 10px;
    border-radius: 7px;
    box-shadow:
      0 3px 0 #99F6E4,
      0 8px 18px rgba(4, 42, 39, 0.32);
  }
  .local {
    font-size: 13px;
    font-weight: 700;
    color: #ECFEFF;
    letter-spacing: -0.01em;
    text-shadow: 0 1px 6px rgba(4, 42, 39, 0.22);
  }
  .browser-card {
    position: absolute;
    right: 14px;
    top: 15px;
    width: 216px;
    height: 250px;
    border-radius: 16px;
    background: #0A3734;
    border: 2px solid rgba(255, 255, 255, 0.62);
    transform: rotate(-2.2deg);
    box-shadow:
      0 24px 48px rgba(4, 38, 35, 0.48),
      0 6px 16px rgba(4, 38, 35, 0.24);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    z-index: 2;
  }
  .bc-head {
    height: 23px;
    background: #062826;
    border-bottom: 1px solid rgba(94, 234, 212, 0.16);
    display: flex;
    align-items: center;
    padding: 0 9px;
    gap: 4.5px;
    flex-shrink: 0;
  }
  .d { width: 5.5px; height: 5.5px; border-radius: 50%; }
  .addr {
    margin-left: 6px;
    height: 9.5px;
    width: 96px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.12);
  }
  .sp-btn {
    margin-left: auto;
    width: 14px;
    height: 10px;
    border-radius: 2.5px;
    border: 1.5px solid #5EEAD4;
    position: relative;
  }
  .sp-btn::after {
    content: '';
    position: absolute;
    right: 1px;
    top: 1px;
    bottom: 1px;
    width: 4.5px;
    background: #5EEAD4;
    border-radius: 1px;
  }
  .bc-body {
    flex: 1;
    display: flex;
    min-height: 0;
  }
  .bc-web {
    width: 46px;
    background: linear-gradient(180deg, #0B3A37 0%, #072826 100%);
    padding: 10px 6px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .w-nav {
    height: 6px;
    width: 24px;
    border-radius: 3px;
    background: rgba(94, 234, 212, 0.35);
  }
  .w-hero {
    height: 36px;
    border-radius: 6px;
    background: linear-gradient(135deg, rgba(251, 113, 133, 0.52), rgba(251, 191, 36, 0.36));
    border: 1px solid rgba(255, 255, 255, 0.16);
  }
  .w-bar {
    height: 5px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.14);
  }
  .w-card {
    height: 46px;
    border-radius: 6px;
    margin-top: 3px;
    background: rgba(45, 212, 191, 0.18);
    border: 1px solid rgba(94, 234, 212, 0.2);
  }
  .bc-side {
    flex: 1;
    background: #FFFFFF;
    border-left: 2.5px solid #14B8A6;
    padding: 9px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-shadow: -6px 0 18px rgba(20, 184, 166, 0.24);
  }
  .bc-search {
    height: 25px;
    border-radius: 7px;
    background: #F1F5F9;
    border: 1px solid #E2E8F0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 7px;
    font-size: 10px;
    font-weight: 700;
    color: #475569;
    flex-shrink: 0;
  }
  .bc-search svg { width: 11.5px; height: 11.5px; color: #0F766E; }
  .bc-search-left { display: flex; align-items: center; gap: 4.5px; }
  .bc-kbd {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 9.5px;
    font-weight: 800;
    color: #0F766E;
    background: #FFFFFF;
    padding: 1.5px 5px;
    border-radius: 4px;
    border: 1px solid #CBD5E1;
  }
  .grid6 {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    grid-template-rows: repeat(3, 1fr);
    gap: 7.5px;
  }
  .sq {
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #FFFFFF;
  }
  .sq svg { width: 26px; height: 26px; }
  .c1 {
    background: linear-gradient(145deg, #0D9488, #14B8A6);
    box-shadow: 0 5px 12px rgba(13, 148, 136, 0.3), inset 0 1.5px 0 rgba(255, 255, 255, 0.42);
  }
  .c2 {
    background: linear-gradient(145deg, #EA580C, #F59E0B);
    box-shadow: 0 5px 12px rgba(234, 88, 12, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.42);
  }
  .c3 {
    background: linear-gradient(145deg, #E11D48, #FB7185);
    box-shadow: 0 5px 12px rgba(225, 29, 72, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.42);
  }
  .c4 {
    background: linear-gradient(145deg, #0284C7, #38BDF8);
    box-shadow: 0 5px 12px rgba(2, 132, 199, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.42);
  }
  .c5 {
    background: linear-gradient(145deg, #4F46E5, #818CF8);
    box-shadow: 0 5px 12px rgba(79, 70, 229, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.42);
  }
  .c6 {
    background: linear-gradient(145deg, #059669, #34D399);
    box-shadow: 0 5px 12px rgba(5, 150, 105, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.42);
  }
</style>
</head>
<body>
  <div class="dots-accent"></div>
  <div class="ring1"></div>
  <div class="ring2"></div>

  <div class="left">
    <div class="brand">
      <img src="${iconUri}" alt="TinySide" />
      <span class="brand-name">TinySide</span>
    </div>
    <div class="hero">
      <div class="big-row">
        <span class="num">30+</span>
        <span class="tools-word">Tools</span>
      </div>
      <div class="sub">One Side Panel</div>
    </div>
    <div class="meta">
      <span class="kbd">⌘K</span>
      <span class="local">100% Local</span>
    </div>
  </div>

  <div class="browser-card">
    <div class="bc-head">
      <i class="d" style="background:#FB7185"></i>
      <i class="d" style="background:#FBBF24"></i>
      <i class="d" style="background:#34D399"></i>
      <div class="addr"></div>
      <div class="sp-btn"></div>
    </div>
    <div class="bc-body">
      <div class="bc-web">
        <div class="w-nav"></div>
        <div class="w-hero"></div>
        <div class="w-bar"></div>
        <div class="w-bar" style="width:72%"></div>
        <div class="w-card"></div>
        <div class="w-bar"></div>
        <div class="w-bar" style="width:60%"></div>
      </div>
      <div class="bc-side">
        <div class="bc-search">
          <span class="bc-search-left">${PROMO_ICONS.search} Tools</span>
          <span class="bc-kbd">⌘K</span>
        </div>
        <div class="grid6">
          <div class="sq c1">${PROMO_ICONS.json}</div>
          <div class="sq c2">${PROMO_ICONS.capture}</div>
          <div class="sq c3">${PROMO_ICONS.pipette}</div>
          <div class="sq c4">${PROMO_ICONS.qr}</div>
          <div class="sq c5">${PROMO_ICONS.ai}</div>
          <div class="sq c6">${PROMO_ICONS.pdf}</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildMarqueeHtml(iconUri, menuShotUri, jsonShotUri) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1400px;
    height: 560px;
    overflow: hidden;
    font-family: 'Inter Display', 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
    -webkit-font-smoothing: antialiased;
    background:
      radial-gradient(640px 520px at 78% 34%, rgba(153, 246, 228, 0.36), transparent 64%),
      radial-gradient(520px 460px at 8% 96%, rgba(4, 58, 54, 0.65), transparent 68%),
      radial-gradient(420px 320px at 14% 6%, rgba(45, 212, 191, 0.24), transparent 70%),
      linear-gradient(124deg, #0A675F 0%, #0E8B7E 48%, #12AD9D 100%);
    color: #FFFFFF;
    position: relative;
  }
  .dots-accent {
    position: absolute;
    left: 0;
    top: 0;
    width: 620px;
    height: 560px;
    background-image: radial-gradient(rgba(255, 255, 255, 0.12) 1.2px, transparent 1.2px);
    background-size: 22px 22px;
    mask-image: radial-gradient(ellipse 85% 75% at 24% 50%, black 15%, transparent 100%);
    pointer-events: none;
  }
  .ring1 {
    position: absolute;
    width: 780px;
    height: 780px;
    border-radius: 50%;
    border: 1.5px solid rgba(255, 255, 255, 0.14);
    right: -120px;
    top: -120px;
    pointer-events: none;
  }
  .ring2 {
    position: absolute;
    width: 560px;
    height: 560px;
    border-radius: 50%;
    border: 1.5px solid rgba(255, 255, 255, 0.12);
    right: -10px;
    top: -10px;
    pointer-events: none;
  }
  .stage {
    position: relative;
    z-index: 2;
    height: 100%;
    padding: 48px 60px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 44px;
  }
  .left {
    width: 530px;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    align-self: flex-start;
  }
  .brand img {
    width: 52px;
    height: 52px;
    border-radius: 14px;
    box-shadow:
      0 8px 22px rgba(4, 42, 39, 0.4),
      0 0 0 2px rgba(255, 255, 255, 0.56);
  }
  .brand-label {
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #FFFFFF;
  }
  .brand-sub {
    font-size: 13.5px;
    font-weight: 600;
    color: #CCFBF1;
    margin-top: 2px;
  }
  h1 {
    font-size: 58px;
    line-height: 1.02;
    font-weight: 900;
    letter-spacing: -0.04em;
    text-shadow: 0 8px 24px rgba(4, 42, 39, 0.28);
  }
  h1 em {
    font-style: normal;
    color: #CCFBF1;
  }
  .lead {
    font-size: 18px;
    line-height: 1.48;
    font-weight: 500;
    color: #ECFEFF;
    max-width: 490px;
  }
  .jewel-strip {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .jsq {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #FFFFFF;
    box-shadow: 0 6px 14px rgba(4, 42, 39, 0.3), inset 0 1.5px 0 rgba(255, 255, 255, 0.45);
  }
  .jsq svg { width: 20px; height: 20px; }
  .j1 { background: linear-gradient(145deg, #0D9488, #14B8A6); }
  .j2 { background: linear-gradient(145deg, #EA580C, #F59E0B); }
  .j3 { background: linear-gradient(145deg, #E11D48, #FB7185); }
  .j4 { background: linear-gradient(145deg, #0284C7, #38BDF8); }
  .j5 { background: linear-gradient(145deg, #4F46E5, #818CF8); }
  .j6 { background: linear-gradient(145deg, #059669, #34D399); }

  .chips {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 2px;
  }
  .keycap {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 14px;
    font-weight: 800;
    color: #0B5E57;
    background: #FFFFFF;
    padding: 7px 13px;
    border-radius: 9px;
    box-shadow: 0 3px 0 #99F6E4, 0 10px 22px rgba(4, 42, 39, 0.3);
  }
  .pill {
    font-size: 13.5px;
    font-weight: 700;
    color: #F0FDFA;
    background: rgba(4, 47, 46, 0.38);
    border: 1px solid rgba(255, 255, 255, 0.28);
    padding: 7px 13px;
    border-radius: 9px;
  }
  .right {
    flex: 1;
    height: 100%;
    position: relative;
    display: flex;
    align-items: flex-start;
    justify-content: flex-end;
    gap: 24px;
    padding-top: 12px;
  }
  .shot-card {
    width: 342px;
    border-radius: 16px;
    overflow: hidden;
    background: #FFFFFF;
    border: 2px solid rgba(255, 255, 255, 0.72);
    box-shadow:
      0 28px 60px rgba(4, 38, 35, 0.45),
      0 8px 18px rgba(4, 38, 35, 0.22);
    transform: rotate(-1.4deg);
  }
  .shot-card.second {
    margin-top: 34px;
    transform: rotate(1.2deg);
  }
  .shot-chrome {
    height: 28px;
    background: #072C2A;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px;
  }
  .shot-dots { display: flex; gap: 5px; }
  .shot-dots i { width: 7px; height: 7px; border-radius: 50%; display: block; }
  .shot-label {
    font-size: 11px;
    font-weight: 700;
    color: #99F6E4;
    letter-spacing: 0.01em;
  }
  .shot-card img {
    width: 100%;
    display: block;
  }
</style>
</head>
<body>
  <div class="dots-accent"></div>
  <div class="ring1"></div>
  <div class="ring2"></div>
  <div class="stage">
    <div class="left">
      <div class="brand">
        <img src="${iconUri}" alt="TinySide" />
        <div>
          <div class="brand-label">TinySide 小锦囊</div>
          <div class="brand-sub">Chrome &amp; Edge · Manifest V3</div>
        </div>
      </div>
      <h1>30+ <em>Tools.</em><br/>One Side Panel.</h1>
      <p class="lead">Screenshot, Color Picker, QR, JSON, PDF &amp; BYOK AI — all docked right beside any webpage, 100% local.</p>
      <div class="jewel-strip">
        <div class="jsq j1">${PROMO_ICONS.json}</div>
        <div class="jsq j2">${PROMO_ICONS.capture}</div>
        <div class="jsq j3">${PROMO_ICONS.pipette}</div>
        <div class="jsq j4">${PROMO_ICONS.qr}</div>
        <div class="jsq j5">${PROMO_ICONS.ai}</div>
        <div class="jsq j6">${PROMO_ICONS.pdf}</div>
      </div>
      <div class="chips">
        <span class="keycap">Alt+Shift+S</span>
        <span class="keycap">⌘K</span>
        <span class="pill">100% Local</span>
        <span class="pill">EN / 中文</span>
      </div>
    </div>
    <div class="right">
      <div class="shot-card">
        <div class="shot-chrome">
          <span class="shot-dots">
            <i style="background:#FB7185"></i>
            <i style="background:#FBBF24"></i>
            <i style="background:#34D399"></i>
          </span>
          <span class="shot-label">Side Panel · 30+ Tools</span>
        </div>
        <img src="${menuShotUri}" alt="Tools Menu" />
      </div>
      <div class="shot-card second">
        <div class="shot-chrome">
          <span class="shot-dots">
            <i style="background:#FB7185"></i>
            <i style="background:#FBBF24"></i>
            <i style="background:#34D399"></i>
          </span>
          <span class="shot-label">JSON · BigInt Lossless</span>
        </div>
        <img src="${jsonShotUri}" alt="JSON Formatter" />
      </div>
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  if (!existsSync(EXT_DIR)) {
    throw new Error(`Missing built extension at ${EXT_DIR}. Run "pnpm build" first.`);
  }

  mkdirSync(ASSETS_DIR, { recursive: true });

  // 1. Render crisp 128x128 & 300x300 store icons from assets/icon.svg
  const iconSvg = readFileSync(path.join(ROOT, 'assets/icon.svg'), 'utf-8');
  const icon128Buf = new Resvg(iconSvg, { fitTo: { mode: 'width', value: 128 } }).render().asPng();
  const icon300Buf = new Resvg(iconSvg, { fitTo: { mode: 'width', value: 300 } }).render().asPng();
  const icon128Path = path.join(ASSETS_DIR, 'icon-128x128.png');
  const icon300Path = path.join(ASSETS_DIR, 'icon-300x300.png');
  writeFileSync(icon128Path, icon128Buf);
  writeFileSync(icon300Path, icon300Buf);
  assertPngSize(icon128Path, 128, 128);
  assertPngSize(icon300Path, 300, 300);

  // 2. Launch real built extension in Playwright to capture genuine UI views
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'tinyside-store-'));
  let context;
  const executablePath = resolveChromiumExecutable();
  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
      ...(executablePath ? { executablePath } : {}),
      args: [
        `--disable-extensions-except=${EXT_DIR}`,
        `--load-extension=${EXT_DIR}`,
        '--no-sandbox',
      ],
    });

    let [sw] = context.serviceWorkers();
    if (!sw) {
      sw = await context.waitForEvent('serviceworker', { timeout: 15_000 });
    }
    const extensionId = new URL(sw.url()).hostname;

    const page = await context.newPage();

    // Helper to capture raw buffer of an extension view
    const captureSidePanel = async ({ locale, theme, openMenu, toolId }) => {
      await page.setViewportSize({ width: 400, height: 640 });
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      await setExtensionSettings(page, { locale, theme });
      await page.reload();
      await page.getByTestId('back-to-menu-btn').waitFor({ state: 'visible' });
      if (toolId && toolId !== 'json-format') {
        await page.getByTestId('back-to-menu-btn').click();
        await page.getByTestId(`menu-tool-${toolId}`).click();
      }
      if (toolId === 'datetime-calc') {
        await page.getByTestId('dt-input').waitFor({ state: 'visible' });
        await page.getByTestId('dt-input').fill('1786543219876');
      } else {
        const outputEditor = page.getByTestId('json-output-editor');
        await outputEditor.waitFor({ state: 'visible' });
        await outputEditor.getByText('TinySide').waitFor({ state: 'visible', timeout: 8_000 });
      }
      if (openMenu) {
        await page.getByTestId('back-to-menu-btn').click();
        await page.getByTestId('sidepanel-tool-menu').waitFor({ state: 'visible' });
      }
      await waitTwoFrames(page);
      return page.screenshot({ animations: 'disabled' });
    };

    // Capture raw real UI components for showcases & promo banners
    const spMenuLightEn = await captureSidePanel({
      locale: 'en',
      theme: 'light',
      openMenu: true,
      toolId: 'json-format',
    });
    const spJsonLightEn = await captureSidePanel({
      locale: 'en',
      theme: 'light',
      openMenu: false,
      toolId: 'json-format',
    });
    const spDtLightEn = await captureSidePanel({
      locale: 'en',
      theme: 'light',
      openMenu: false,
      toolId: 'datetime-calc',
    });
    const spMenuBilingualDark = await captureSidePanel({
      locale: 'zh-en',
      theme: 'dark',
      openMenu: true,
      toolId: 'datetime-calc',
    });
    const spJsonBilingualLight = await captureSidePanel({
      locale: 'zh-en',
      theme: 'light',
      openMenu: false,
      toolId: 'json-format',
    });

    // Capture real Popup with smart detection (13-digit timestamp)
    await page.setViewportSize({ width: 380, height: 560 });
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await setExtensionSettings(page, { locale: 'en', theme: 'light' });
    await page.reload();
    const popupInput = page.locator('input[cmdk-input]');
    await popupInput.waitFor({ state: 'visible' });
    await popupInput.fill('1786543219876');
    await waitTwoFrames(page);
    const popupDetectedEn = await page.screenshot({ animations: 'disabled' });

    // Screenshot 2: Direct 1280x800 Workspace JSON Formatter (Light, Tree View)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=json-format`);
    await setExtensionSettings(page, { locale: 'en', theme: 'light' });
    await page.reload();
    const wsOutput = page.getByTestId('json-output-editor');
    await wsOutput.waitFor({ state: 'visible' });
    await wsOutput.getByText('TinySide').waitFor({ state: 'visible', timeout: 8_000 });
    await waitTwoFrames(page);
    const shot2Path = path.join(ASSETS_DIR, 'screenshot-02-workspace-json-tree-1280x800.png');
    await page.screenshot({ path: shot2Path, animations: 'disabled' });
    assertPngSize(shot2Path, 1280, 800);

    // Screenshot 4: Direct 1280x800 Workspace Dark Theme (Timestamp Converter)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=datetime-calc`);
    await setExtensionSettings(page, { locale: 'en', theme: 'dark' });
    await page.reload();
    await page.getByTestId('dt-input').fill('1786543219876');
    await waitTwoFrames(page);
    const shot4Path = path.join(ASSETS_DIR, 'screenshot-04-devtools-dark-mode-1280x800.png');
    await page.screenshot({ path: shot4Path, animations: 'disabled' });
    assertPngSize(shot4Path, 1280, 800);

    // Reset settings back to light / en
    await setExtensionSettings(page, { locale: 'en', theme: 'light', lastToolId: 'json-format' });

    // Render composed 1280x800 showcase screenshots & promo tiles on a clean render page
    const renderPage = await context.newPage();

    const renderHtmlToPng = async (html, width, height, outPath, opts) => {
      await renderPage.setViewportSize({ width, height });
      await renderPage.setContent(html, { waitUntil: 'load' });
      await renderPage.evaluate(() => globalThis.document.fonts.ready);
      await waitTwoFrames(renderPage);
      await renderPage.screenshot({ path: outPath, animations: 'disabled' });
      assertPngSize(outPath, width, height, opts);
    };

    // Screenshot 1: Side Panel Tools Menu + JSON Formatter with Back-to-Menu
    await renderHtmlToPng(
      buildShowcaseHtml({
        width: 1280,
        height: 800,
        theme: 'light',
        eyebrow: 'Side Panel Toolbox · Alt+Shift+S',
        title: '30+ Local Tools Right Beside Any Webpage',
        subtitle:
          'Browse categorized tools from the built-in menu, jump in instantly, and return with one click.',
        pills: ['30+ Tools Ready', 'Zero Telemetry', 'Web Worker', 'Manifest V3'],
        frames: [
          {
            caption: 'Side Panel · Tools Menu',
            src: pngDataUri(spMenuLightEn),
            displayWidth: 410,
          },
          {
            caption: 'Side Panel · JSON Formatter (Lossless BigInt)',
            src: pngDataUri(spJsonLightEn),
            displayWidth: 410,
          },
        ],
      }),
      1280,
      800,
      path.join(ASSETS_DIR, 'screenshot-01-sidepanel-and-menu-1280x800.png'),
    );

    // Screenshot 3: Popup Smart Detection + Timestamp Converter
    await renderHtmlToPng(
      buildShowcaseHtml({
        width: 1280,
        height: 800,
        theme: 'light',
        eyebrow: 'Cmd/Ctrl+K · Smart Paste Detection',
        title: 'Paste Anything — Instant Tool Detection',
        subtitle:
          'Automatically recognizes Unix timestamps, JSON, JWTs, Crontab expressions, colors, and Data URIs.',
        pills: ['Cmd/Ctrl+K', 'Clipboard Detect', 'Zero Latency'],
        frames: [
          {
            caption: 'Popup Launcher · Auto-Detected Timestamp',
            src: pngDataUri(popupDetectedEn),
            displayWidth: 400,
          },
          {
            caption: 'Side Panel · Timestamp & Timezone Converter',
            src: pngDataUri(spDtLightEn),
            displayWidth: 410,
          },
        ],
      }),
      1280,
      800,
      path.join(ASSETS_DIR, 'screenshot-03-command-palette-smart-detect-1280x800.png'),
    );

    // Screenshot 5: Bilingual (EN / 中文) & Dual Theme
    await renderHtmlToPng(
      buildShowcaseHtml({
        width: 1280,
        height: 800,
        theme: 'dark',
        eyebrow: '3-Mode Language · Light & Dark Themes',
        title: 'English, 中文, and EN / 中文 Bilingual Mode',
        subtitle:
          'Switch UI language and theme on the fly with zero layout overflow across Side Panel, Popup, and Workspace.',
        pills: ['EN', '中文', 'EN/中 Bilingual', 'Light & Dark'],
        frames: [
          {
            caption: 'Side Panel Menu · Dark + EN/中',
            src: pngDataUri(spMenuBilingualDark),
            displayWidth: 410,
          },
          {
            caption: 'JSON Formatter · Light + EN/中',
            src: pngDataUri(spJsonBilingualLight),
            displayWidth: 410,
          },
        ],
      }),
      1280,
      800,
      path.join(ASSETS_DIR, 'screenshot-05-bilingual-24-tools-1280x800.png'),
    );

    // Small Promotional Tile (440x280, 24-bit opaque PNG)
    await renderHtmlToPng(
      buildSmallPromoHtml(pngDataUri(icon128Buf)),
      440,
      280,
      path.join(ASSETS_DIR, 'promo-small-440x280.png'),
      { requireOpaque: true },
    );

    // Marquee / Large Promotional Banner (1400x560, 24-bit opaque PNG)
    await renderHtmlToPng(
      buildMarqueeHtml(
        pngDataUri(icon128Buf),
        pngDataUri(spMenuLightEn),
        pngDataUri(spJsonLightEn),
      ),
      1400,
      560,
      path.join(ASSETS_DIR, 'promo-marquee-1400x560.png'),
      { requireOpaque: true },
    );

    await renderPage.close();
    await page.close();
  } finally {
    await context?.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }

  // 3. Copy Chrome & Edge store zips and write SHA256SUMS.txt into release folder
  const zipNames = [`tinyside-${VERSION}-chrome.zip`, `tinyside-${VERSION}-edge.zip`];
  const checksumLines = [];
  for (const name of zipNames) {
    const src = path.join(ROOT, '.output', name);
    if (!existsSync(src)) {
      throw new Error(`Missing zip package ${src}. Run "pnpm zip && pnpm zip:edge" first.`);
    }
    const dst = path.join(OUT_DIR, name);
    copyFileSync(src, dst);
    checksumLines.push(`${sha256File(dst)}  ${name}`);
    console.log(`✓ ${path.relative(ROOT, dst)}`);
  }
  const sumsPath = path.join(OUT_DIR, 'SHA256SUMS.txt');
  writeFileSync(sumsPath, `${checksumLines.join('\n')}\n`, 'utf-8');
  console.log(`✓ ${path.relative(ROOT, sumsPath)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
