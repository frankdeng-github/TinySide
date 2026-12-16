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
  locale: 'en',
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
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1280px;
    height: 640px;
    overflow: hidden;
    font-family: 'Inter Display', 'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
    -webkit-font-smoothing: antialiased;
    background:
      radial-gradient(620px 520px at 78% 30%, rgba(153, 246, 228, 0.36), transparent 64%),
      radial-gradient(520px 460px at 8% 96%, rgba(4, 58, 54, 0.65), transparent 68%),
      radial-gradient(420px 320px at 14% 6%, rgba(45, 212, 191, 0.24), transparent 70%),
      linear-gradient(124deg, #0A675F 0%, #0E8B7E 48%, #12AD9D 100%);
    color: #FFFFFF;
    position: relative;
  }
  .dots {
    position: absolute;
    left: 0;
    top: 0;
    width: 580px;
    height: 640px;
    background-image: radial-gradient(rgba(255, 255, 255, 0.12) 1.2px, transparent 1.2px);
    background-size: 22px 22px;
    mask-image: radial-gradient(ellipse 85% 75% at 24% 50%, black 15%, transparent 100%);
  }
  .ring1 {
    position: absolute;
    width: 780px;
    height: 780px;
    border-radius: 50%;
    border: 1.5px solid rgba(255, 255, 255, 0.14);
    right: -130px;
    top: -120px;
  }
  .layout {
    position: relative;
    z-index: 2;
    height: 640px;
    padding: 46px 48px 0;
    display: grid;
    grid-template-columns: 440px 1fr;
    gap: 36px;
    align-items: start;
  }
  .copy {
    padding-top: 26px;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .brand img {
    width: 52px;
    height: 52px;
    border-radius: 14px;
    box-shadow: 0 8px 22px rgba(4, 42, 39, 0.4), 0 0 0 2px rgba(255, 255, 255, 0.56);
  }
  .brand-title {
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #FFFFFF;
  }
  .brand-sub {
    font-size: 13px;
    font-weight: 600;
    color: #CCFBF1;
    margin-top: 2px;
  }
  h1 {
    font-size: 52px;
    font-weight: 900;
    line-height: 1.03;
    letter-spacing: -0.04em;
    color: #FFFFFF;
    text-shadow: 0 8px 24px rgba(4, 42, 39, 0.28);
  }
  h1 em {
    font-style: normal;
    color: #CCFBF1;
  }
  p {
    font-size: 16.5px;
    line-height: 1.55;
    color: #ECFEFF;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
    padding-top: 4px;
  }
  .kbd {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 13px;
    font-weight: 800;
    padding: 6px 12px;
    border-radius: 8px;
    background: #FFFFFF;
    color: #0B5E57;
    box-shadow: 0 3px 0 #99F6E4, 0 8px 18px rgba(4, 42, 39, 0.3);
  }
  .pill {
    font-size: 13px;
    font-weight: 700;
    padding: 6px 12px;
    border-radius: 8px;
    background: rgba(4, 47, 46, 0.38);
    border: 1px solid rgba(255, 255, 255, 0.28);
    color: #F0FDFA;
  }
  .stage {
    position: relative;
    height: 594px;
  }
  .win {
    position: absolute;
    border-radius: 14px;
    overflow: hidden;
    background: #FFFFFF;
    border: 2px solid rgba(255, 255, 255, 0.72);
    box-shadow: 0 26px 56px rgba(4, 38, 35, 0.45), 0 6px 16px rgba(4, 38, 35, 0.22);
  }
  .win img {
    display: block;
    width: 100%;
    height: auto;
  }
  .win-workspace {
    top: 18px;
    right: 0;
    width: 632px;
    z-index: 1;
  }
  .win-menu {
    top: 120px;
    left: 0;
    width: 284px;
    z-index: 2;
    box-shadow: 0 30px 64px rgba(4, 38, 35, 0.54), 0 6px 18px rgba(4, 38, 35, 0.28);
  }
</style>
</head>
<body>
  <div class="dots"></div>
  <div class="ring1"></div>
  <div class="layout">
    <div class="copy">
      <div class="brand">
        <img src="${iconSvgDataUri}" alt="TinySide" />
        <div>
          <div class="brand-title">TinySide 小锦囊</div>
          <div class="brand-sub">Chrome &amp; Edge · Manifest V3</div>
        </div>
      </div>
      <h1>30+ <em>Tools.</em><br/>One Side Panel.</h1>
      <p>27 offline developer &amp; everyday tool modules right beside any webpage — JSON, Timestamps, Image Studio, Text Diff, Local PDF, QR &amp; BYOK AI.</p>
      <div class="tags">
        <span class="kbd">Alt+Shift+S</span>
        <span class="kbd">⌘K</span>
        <span class="pill">100% Local</span>
        <span class="pill">Zero Telemetry</span>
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
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH && existsSync(process.env.PLAYWRIGHT_EXECUTABLE_PATH)) {
    return process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  }
  const defaultExec = chromium.executablePath();
  if (existsSync(defaultExec)) return undefined;

  const cacheDir =
    process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache', 'ms-playwright');
  if (existsSync(cacheDir)) {
    const candidates = readdirSync(cacheDir)
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const dir of candidates) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const bin = path.join(cacheDir, dir, sub);
        if (existsSync(bin)) return bin;
      }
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

    // 1. Side Panel: JSON Formatter & Tools Menu (EN default, light)
    await page.setViewportSize({ width: 400, height: 660 });
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await setExtensionSettings(page, { locale: 'en', theme: 'light', lastToolId: 'json-format' });
    await page.reload();
    await page.getByTestId('back-to-menu-btn').waitFor({ state: 'visible' });
    const spJsonOut = page.getByTestId('json-output-editor');
    await spJsonOut.waitFor({ state: 'visible' });
    await spJsonOut.getByText('TinySide').waitFor({ state: 'visible', timeout: 8_000 });
    await waitReady(page, 250);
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

    // 3. Popup: Smart Paste Detection (EN, light)
    await page.setViewportSize({ width: 380, height: 560 });
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await setExtensionSettings(page, { locale: 'en', theme: 'light' });
    await page.reload();
    const popupInput = page.locator('input[cmdk-input]');
    await popupInput.waitFor({ state: 'visible' });
    await popupInput.fill('1786543219876');
    await waitReady(page, 250);
    await saveShot('popup-detect-zh.png');

    // 4. Workspace: JSON Formatter (EN, light)
    await page.setViewportSize({ width: 1200, height: 760 });
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=json-format`);
    await setExtensionSettings(page, { locale: 'en', theme: 'light' });
    await page.reload();
    const wsJsonOut = page.getByTestId('json-output-editor');
    await wsJsonOut.waitFor({ state: 'visible' });
    await wsJsonOut.getByText('TinySide').waitFor({ state: 'visible', timeout: 8_000 });
    await waitReady(page, 250);
    const wsJsonBuf = await saveShot('workspace-json-zh.png');

    // 5. Workspace: DateTime Calculator (EN, dark)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=datetime-calc`);
    await setExtensionSettings(page, { locale: 'en', theme: 'dark' });
    await page.reload();
    await page.getByTestId('dt-input').waitFor({ state: 'visible' });
    await page.getByTestId('dt-input').fill('1786543219876');
    await waitReady(page, 300);
    await saveShot('workspace-datetime-dark.png');

    // 6. Workspace: Encode/Decode JWT (EN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=en-decode`);
    await setExtensionSettings(page, { locale: 'en', theme: 'light' });
    await page.reload();
    await waitReady(page, 450);
    await saveShot('workspace-encode-jwt-zh.png');

    // 7. Workspace: RegExp Tester (EN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=regexp-tester`);
    await waitReady(page, 500);
    await saveShot('workspace-regexp-zh.png');

    // 8. Workspace: Radix & Color (EN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=radix-color`);
    await waitReady(page, 450);
    await saveShot('workspace-radix-color-zh.png');

    // 9. Workspace: QR & Barcode (EN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=qrcode-barcode`);
    await waitReady(page, 500);
    await saveShot('workspace-qrcode-zh.png');

    // 10. Workspace: Tool Manager & Permissions (EN, light)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=tool-manager`);
    await waitReady(page, 450);
    await saveShot('workspace-tool-manager-zh.png');

    // 11. Wave 5: Image Studio (loaded with real promo PNG showing live WebP compression!)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=image-studio`);
    await waitReady(page, 300);
    const sampleImgPath = existsSync(path.join(ROOT, 'outputs/store-release-0.2.0/assets/promo-small-440x280.png'))
      ? path.join(ROOT, 'outputs/store-release-0.2.0/assets/promo-small-440x280.png')
      : path.join(ROOT, 'public/icon/128.png');
    await page.locator('input[type="file"]').first().setInputFiles(sampleImgPath);
    await waitReady(page, 600);
    await saveShot('workspace-image-studio.png');

    // 12. Wave 5: Text Workbench (live Worker diff!)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=text-workbench`);
    await page.getByTestId('text-diff-left').waitFor({ state: 'visible' });
    await waitReady(page, 450);
    await saveShot('workspace-text-workbench.png');

    // 13. Wave 5: Local PDF Toolkit (Watermark & Page Numbers tab for rich UI showcase)
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=pdf-toolkit`);
    await waitReady(page, 300);
    await page.getByRole('tab', { name: /Watermark|水印/i }).click();
    await page.locator('input[type="text"]').first().fill('CONFIDENTIAL · TinySide');
    await waitReady(page, 350);
    await saveShot('workspace-pdf-toolkit.png');

    // 14. Composed Hero Banner for README & og:image (1280x640)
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
    await renderPage.evaluate(() => globalThis.document.fonts.ready);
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
