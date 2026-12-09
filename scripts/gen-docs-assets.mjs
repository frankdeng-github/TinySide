/**
 * Generate crisp, genuine extension UI screenshots for the GitHub Pages
 * documentation site (docs/assets/) and illustrated README.md.
 *
 * Prerequisites:
 *   pnpm build
 *
 * Usage:
 *   node scripts/gen-docs-assets.mjs
 */
import { Buffer } from 'node:buffer';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT_DIR = path.join(ROOT, '.output/chrome-mv3');
const DOCS_ASSETS_DIR = path.join(ROOT, 'docs/assets');

const FULL_DEFAULT_SETTINGS = {
  theme: 'light',
  locale: 'zh-CN',
  iconAction: 'popup',
  favorites: ['json-format', 'datetime-calc', 'en-decode', 'qrcode-barcode'],
  disabledTools: [],
  lastToolId: 'json-format',
  jsonAutoView: { enabled: false, origins: [] },
  datetime: {
    timezone: 'auto',
    pinnedTimezones: ['UTC', 'Asia/Shanghai', 'America/New_York', 'Europe/London', 'Asia/Tokyo'],
    defaultUnit: 'ms',
  },
};

function pngDataUri(buf) {
  return `data:image/png;base64,${buf.toString('base64')}`;
}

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

async function waitReady(page, extraMs = 250) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(resolve)),
      ),
  );
  if (extraMs > 0) {
    await page.waitForTimeout(extraMs);
  }
}

function buildHeroBannerHtml({ iconSvgDataUri, menuUri, workspaceUri }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1280px;
    height: 640px;
    overflow: hidden;
    background-color: #FAFAF9;
    background-image: radial-gradient(rgba(28, 28, 26, 0.055) 1px, transparent 1px);
    background-size: 20px 20px;
    color: #1C1C1A;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .accent-bar { height: 4px; width: 100%; background: #0F766E; }
  .layout {
    height: 636px;
    padding: 40px 44px 0;
    display: grid;
    grid-template-columns: 440px 1fr;
    gap: 36px;
    align-items: start;
  }
  .copy {
    padding-top: 26px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .brand img {
    width: 52px;
    height: 52px;
    border-radius: 13px;
    box-shadow: 0 6px 18px rgba(15, 118, 110, 0.2);
  }
  .brand-title {
    font-size: 21px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: #1C1C1A;
  }
  .brand-sub {
    font-size: 12px;
    font-weight: 600;
    color: #0F766E;
    margin-top: 2px;
  }
  h1 {
    font-size: 40px;
    font-weight: 750;
    line-height: 1.18;
    letter-spacing: -0.03em;
    color: #1C1C1A;
  }
  p {
    font-size: 16px;
    line-height: 1.65;
    color: #5F5E5A;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 4px;
  }
  .tag {
    font-size: 12px;
    font-weight: 600;
    padding: 5px 10px;
    border-radius: 6px;
    border: 1px solid rgba(28, 28, 26, 0.1);
    background: #FFFFFF;
    color: #5F5E5A;
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .tag.teal {
    background: #E6F2F0;
    border-color: rgba(15, 118, 110, 0.24);
    color: #0F766E;
  }
  .stage {
    position: relative;
    height: 596px;
  }
  .win {
    position: absolute;
    border-radius: 12px;
    overflow: hidden;
    background: #FFFFFF;
    border: 1px solid rgba(28, 28, 26, 0.12);
    box-shadow: 0 22px 48px rgba(28, 28, 26, 0.12), 0 2px 6px rgba(28, 28, 26, 0.05);
  }
  .win img {
    display: block;
    width: 100%;
    height: auto;
  }
  .win-workspace {
    top: 24px;
    right: 0;
    width: 636px;
    z-index: 1;
  }
  .win-menu {
    top: 122px;
    left: 0;
    width: 286px;
    z-index: 2;
    box-shadow: 0 26px 56px rgba(28, 28, 26, 0.18), 0 2px 8px rgba(28, 28, 26, 0.08);
  }
</style>
</head>
<body>
  <div class="accent-bar"></div>
  <div class="layout">
    <div class="copy">
      <div class="brand">
        <img src="${iconSvgDataUri}" alt="TinySide" />
        <div>
          <div class="brand-title">TinySide 小锦囊</div>
          <div class="brand-sub">Chrome &amp; Edge · Manifest V3</div>
        </div>
      </div>
      <h1>浏览器侧边栏里的<br/>全能效率工具箱</h1>
      <p>24 款高频研发与日常工具全部本地离线运行——JSON 大整数无损格式化、时间戳、编解码、正则、截屏取色、二维码与 BYOK AI 助手。</p>
      <div class="tags">
        <span class="tag teal">Alt+Shift+S</span>
        <span class="tag teal">Cmd/Ctrl+K</span>
        <span class="tag">100% 本地离线</span>
        <span class="tag">零遥测</span>
        <span class="tag">中 / EN / 双语</span>
      </div>
    </div>
    <div class="stage">
      <div class="win win-workspace"><img src="${workspaceUri}" alt="Workspace" /></div>
      <div class="win win-menu"><img src="${menuUri}" alt="Tools Menu" /></div>
    </div>
  </div>
</body>
</html>`;
}

function resolveChromiumExecutable() {
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  }
  const defaultExec = chromium.executablePath();
  if (existsSync(defaultExec)) return undefined;

  const cacheDir =
    process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache', 'ms-playwright');
  if (existsSync(cacheDir)) {
    const candidates = readdirSync(cacheDir)
      .filter((name) => name.startsWith('chromium-'))
      .sort()
      .reverse();
    for (const dir of candidates) {
      const bin = path.join(cacheDir, dir, 'chrome-linux64', 'chrome');
      if (existsSync(bin)) return bin;
    }
  }
  return undefined;
}

async function main() {
  if (!existsSync(EXT_DIR)) {
    throw new Error(`Missing built extension at ${EXT_DIR}. Run "pnpm build" first.`);
  }

  mkdirSync(DOCS_ASSETS_DIR, { recursive: true });
  copyFileSync(path.join(ROOT, 'assets/icon.svg'), path.join(DOCS_ASSETS_DIR, 'icon.svg'));
  console.log('✓ docs/assets/icon.svg');

  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'tinyside-docs-'));
  const executablePath = resolveChromiumExecutable();
  let context;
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

    const saveShot = async (filename) => {
      const outPath = path.join(DOCS_ASSETS_DIR, filename);
      const buf = await page.screenshot({ path: outPath, animations: 'disabled' });
      console.log(`✓ docs/assets/${filename} (${Math.round(buf.length / 1024)} KB)`);
      return buf;
    };

    // 1. Side Panel: Tools Menu (zh-CN, light)
    await page.setViewportSize({ width: 400, height: 660 });
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await setExtensionSettings(page, { locale: 'zh-CN', theme: 'light', lastToolId: 'json-format' });
    await page.reload();
    await page.getByTestId('back-to-menu-btn').waitFor({ state: 'visible' });
    await page.getByTestId('json-output-editor').waitFor({ state: 'visible' });
    await waitReady(page, 300);
    await saveShot('sidepanel-json-zh.png');

    await page.getByTestId('back-to-menu-btn').click();
    await page.getByTestId('sidepanel-tool-menu').waitFor({ state: 'visible' });
    await waitReady(page, 250);
    const spMenuBuf = await saveShot('sidepanel-menu-zh.png');

    // 2. Side Panel: Bilingual + Dark Mode
    await setExtensionSettings(page, { locale: 'zh-en', theme: 'dark', lastToolId: 'json-format' });
    await page.reload();
    await page.getByTestId('back-to-menu-btn').waitFor({ state: 'visible' });
    await page.getByTestId('back-to-menu-btn').click();
    await page.getByTestId('sidepanel-tool-menu').waitFor({ state: 'visible' });
    await waitReady(page, 250);
    await saveShot('sidepanel-bilingual-dark.png');

    // 3. Popup: Smart Paste Detection (zh-CN, light)
    await page.setViewportSize({ width: 380, height: 560 });
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await setExtensionSettings(page, { locale: 'zh-CN', theme: 'light' });
    await page.reload();
    const popupInput = page.locator('input[cmdk-input]');
    await popupInput.waitFor({ state: 'visible' });
    await popupInput.fill('1786543219876');
    await waitReady(page, 250);
    await saveShot('popup-detect-zh.png');

    // 4. Workspace: JSON Formatter (zh-CN, light)
    await page.setViewportSize({ width: 1200, height: 760 });
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=json-format`);
    await setExtensionSettings(page, { locale: 'zh-CN', theme: 'light' });
    await page.reload();
    await page.getByTestId('json-output-editor').waitFor({ state: 'visible' });
    await waitReady(page, 350);
    const wsJsonBuf = await saveShot('workspace-json-zh.png');

    // 5. Workspace: DateTime Calculator (zh-CN, dark)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=datetime-calc`);
    await setExtensionSettings(page, { locale: 'zh-CN', theme: 'dark' });
    await page.reload();
    await page.getByTestId('dt-input').waitFor({ state: 'visible' });
    await page.getByTestId('dt-input').fill('1786543219876');
    await waitReady(page, 300);
    await saveShot('workspace-datetime-dark.png');

    // 6. Workspace: Encode/Decode JWT (zh-CN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=en-decode`);
    await setExtensionSettings(page, { locale: 'zh-CN', theme: 'light' });
    await page.reload();
    await waitReady(page, 450);
    await saveShot('workspace-encode-jwt-zh.png');

    // 7. Workspace: RegExp Tester (zh-CN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=regexp-tester`);
    await waitReady(page, 500);
    await saveShot('workspace-regexp-zh.png');

    // 8. Workspace: Radix & Color (zh-CN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=radix-color`);
    await waitReady(page, 450);
    await saveShot('workspace-radix-color-zh.png');

    // 9. Workspace: QR & Barcode (zh-CN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=qrcode-barcode`);
    await waitReady(page, 500);
    await saveShot('workspace-qrcode-zh.png');

    // 10. Workspace: Tool Manager & Permissions (zh-CN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=tool-manager`);
    await waitReady(page, 450);
    await saveShot('workspace-tool-manager-zh.png');

    // 11. Composed Hero Banner for README & og:image (1280x640)
    const iconSvg = readFileSync(path.join(ROOT, 'assets/icon.svg'), 'utf-8');
    const iconSvgDataUri = `data:image/svg+xml;base64,${Buffer.from(iconSvg).toString('base64')}`;
    const renderPage = await context.newPage();
    await renderPage.setViewportSize({ width: 1280, height: 640 });
    await renderPage.setContent(
      buildHeroBannerHtml({
        iconSvgDataUri,
        menuUri: pngDataUri(spMenuBuf),
        workspaceUri: pngDataUri(wsJsonBuf),
      }),
      { waitUntil: 'load' },
    );
    await waitReady(renderPage, 250);
    const heroPath = path.join(DOCS_ASSETS_DIR, 'hero-banner.png');
    const heroBuf = await renderPage.screenshot({ path: heroPath, animations: 'disabled' });
    console.log(`✓ docs/assets/hero-banner.png (${Math.round(heroBuf.length / 1024)} KB)`);

    console.log('\nAll documentation assets generated in docs/assets/.');
  } finally {
    if (context) await context.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
