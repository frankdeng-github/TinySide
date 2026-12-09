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

function readPngSize(filePath) {
  const buf = readFileSync(filePath);
  const sig = buf.subarray(0, 8).toString('hex');
  if (sig !== '89504e470d0a1a0a') {
    throw new Error(`Invalid PNG header in ${filePath}`);
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function assertPngSize(filePath, expectedWidth, expectedHeight) {
  const { width, height } = readPngSize(filePath);
  if (width !== expectedWidth || height !== expectedHeight) {
    throw new Error(
      `Dimension mismatch for ${path.basename(filePath)}: expected ${expectedWidth}x${expectedHeight}, got ${width}x${height}`,
    );
  }
  console.log(`✓ ${path.relative(ROOT, filePath)} (${width}×${height})`);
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
    background-color: #FAFAF9;
    background-image: radial-gradient(rgba(28,28,26,0.06) 1px, transparent 1px);
    background-size: 16px 16px;
    color: #1C1C1A;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .bar { height: 4px; background: #0F766E; width: 100%; }
  .wrap {
    height: 276px;
    padding: 26px 28px 24px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .brand img {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    box-shadow: 0 4px 12px rgba(15, 118, 110, 0.22);
  }
  .brand-name {
    font-size: 24px;
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.1;
  }
  .brand-sub {
    font-size: 12px;
    font-weight: 500;
    color: #0F766E;
    margin-top: 2px;
  }
  .copy {
    font-size: 17px;
    font-weight: 600;
    line-height: 1.35;
    letter-spacing: -0.015em;
    color: #1C1C1A;
  }
  .copy span {
    color: #5F5E5A;
    font-weight: 400;
    font-size: 13px;
    display: block;
    margin-top: 6px;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .tag {
    font-size: 11px;
    font-weight: 600;
    color: #0F766E;
    background: #E6F2F0;
    padding: 4px 8px;
    border-radius: 5px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .tag.neutral {
    color: #5F5E5A;
    background: #FFFFFF;
    border: 1px solid rgba(28,28,26,0.10);
  }
</style>
</head>
<body>
  <div class="bar"></div>
  <div class="wrap">
    <div class="brand">
      <img src="${iconUri}" alt="TinySide" />
      <div>
        <div class="brand-name">TinySide</div>
        <div class="brand-sub">Side Panel Toolbox · 小锦囊</div>
      </div>
    </div>
    <div class="copy">
      24 Local Dev &amp; Everyday Tools
      <span>JSON · Timestamps · Capture · Color · QR · AI</span>
    </div>
    <div class="tags">
      <span class="tag">Alt+Shift+S</span>
      <span class="tag">Cmd+K</span>
      <span class="tag neutral">100% Local</span>
      <span class="tag neutral">MV3</span>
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
    background-color: #FAFAF9;
    background-image: radial-gradient(rgba(28,28,26,0.055) 1px, transparent 1px);
    background-size: 20px 20px;
    color: #1C1C1A;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .top-bar { height: 5px; background: #0F766E; width: 100%; }
  .grid {
    height: 555px;
    padding: 44px 56px 0;
    display: flex;
    align-items: stretch;
    justify-content: space-between;
    gap: 48px;
  }
  .left {
    width: 560px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding-bottom: 44px;
    gap: 20px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .brand img {
    width: 56px;
    height: 56px;
    border-radius: 14px;
    box-shadow: 0 6px 16px rgba(15, 118, 110, 0.22);
  }
  .brand-label {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .brand-sub {
    font-size: 13px;
    font-weight: 500;
    color: #0F766E;
  }
  h1 {
    font-size: 46px;
    line-height: 1.08;
    font-weight: 700;
    letter-spacing: -0.03em;
  }
  p {
    font-size: 17px;
    line-height: 1.5;
    color: #5F5E5A;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }
  .chip {
    font-size: 12.5px;
    font-weight: 600;
    padding: 6px 11px;
    border-radius: 6px;
    border: 1px solid rgba(28,28,26,0.10);
    background: #FFFFFF;
    color: #1C1C1A;
  }
  .chip.accent {
    background: #E6F2F0;
    border-color: rgba(15,118,110,0.25);
    color: #0F766E;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .right {
    flex: 1;
    display: flex;
    align-items: flex-start;
    justify-content: flex-end;
    gap: 22px;
    padding-top: 6px;
  }
  .shot {
    width: 340px;
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid rgba(28,28,26,0.11);
    background: #FFFFFF;
    box-shadow: 0 20px 48px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.05);
  }
  .shot.offset {
    margin-top: 28px;
  }
  .shot img {
    width: 100%;
    display: block;
  }
</style>
</head>
<body>
  <div class="top-bar"></div>
  <div class="grid">
    <div class="left">
      <div class="brand">
        <img src="${iconUri}" alt="TinySide" />
        <div>
          <div class="brand-label">TinySide 小锦囊</div>
          <div class="brand-sub">Chrome &amp; Edge Manifest V3</div>
        </div>
      </div>
      <h1>All-in-One<br/>Side Panel Toolbox</h1>
      <p>24 offline developer &amp; everyday tools in your browser side panel — JSON, Timestamps, Capture, Color Picker, QR, Regex, API &amp; BYOK AI.</p>
      <div class="chips">
        <span class="chip accent">Alt+Shift+S</span>
        <span class="chip accent">Cmd/Ctrl+K</span>
        <span class="chip">100% Local</span>
        <span class="chip">Zero Telemetry</span>
        <span class="chip">EN / 中文</span>
      </div>
    </div>
    <div class="right">
      <div class="shot"><img src="${menuShotUri}" alt="Tools Menu" /></div>
      <div class="shot offset"><img src="${jsonShotUri}" alt="JSON Formatter" /></div>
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
  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: false,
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
        await page.getByTestId('json-output-editor').waitFor({ state: 'visible' });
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
    await page.getByTestId('json-output-editor').waitFor({ state: 'visible' });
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

    const renderHtmlToPng = async (html, width, height, outPath) => {
      await renderPage.setViewportSize({ width, height });
      await renderPage.setContent(html, { waitUntil: 'load' });
      await waitTwoFrames(renderPage);
      await renderPage.screenshot({ path: outPath, animations: 'disabled' });
      assertPngSize(outPath, width, height);
    };

    // Screenshot 1: Side Panel Tools Menu + JSON Formatter with Back-to-Menu
    await renderHtmlToPng(
      buildShowcaseHtml({
        width: 1280,
        height: 800,
        theme: 'light',
        eyebrow: 'Side Panel Toolbox · Alt+Shift+S',
        title: '24 Local Tools Right Beside Any Webpage',
        subtitle:
          'Browse categorized tools from the built-in menu, jump in instantly, and return with one click.',
        pills: ['24 Tools Ready', 'Zero Telemetry', 'Web Worker', 'Manifest V3'],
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

    // Small Promotional Tile (440x280)
    await renderHtmlToPng(
      buildSmallPromoHtml(pngDataUri(icon128Buf)),
      440,
      280,
      path.join(ASSETS_DIR, 'promo-small-440x280.png'),
    );

    // Marquee / Large Promotional Banner (1400x560)
    await renderHtmlToPng(
      buildMarqueeHtml(
        pngDataUri(icon128Buf),
        pngDataUri(spMenuLightEn),
        pngDataUri(spJsonLightEn),
      ),
      1400,
      560,
      path.join(ASSETS_DIR, 'promo-marquee-1400x560.png'),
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
