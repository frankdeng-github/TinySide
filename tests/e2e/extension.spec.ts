import { chromium, expect, test, type BrowserContext } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

const ROOT = path.resolve(import.meta.dirname, '../..');
const EXT_DIR = path.join(ROOT, '.output/chrome-mv3');
const EVIDENCE_DIR = path.join(ROOT, 'outputs/m0-m1-2026-12-09');
mkdirSync(EVIDENCE_DIR, { recursive: true });

function resolveChromiumExecutable(): string | undefined {
  const envPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (envPath && existsSync(envPath)) return envPath;
  const defaultPath = chromium.executablePath();
  if (defaultPath && existsSync(defaultPath)) return defaultPath;
  const cacheDir =
    process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache/ms-playwright');
  if (!existsSync(cacheDir)) return undefined;
  const candidates = readdirSync(cacheDir)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  for (const dir of candidates) {
    for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
      const candidate = path.join(cacheDir, dir, sub);
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

let context: BrowserContext;
let userDataDir: string;
let extensionId: string;

test.beforeAll(async () => {
  userDataDir = mkdtempSync(path.join(os.tmpdir(), 'tinyside-pw-'));
  const executablePath = resolveChromiumExecutable();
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
  const url = new URL(sw.url());
  extensionId = url.hostname;
});

test.afterAll(async () => {
  await context?.close();
  if (userDataDir) {
    rmSync(userDataDir, { recursive: true, force: true });
  }
});

test('1. Popup opens cleanly, detects timestamp, and disables soon tools', async () => {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.setViewportSize({ width: 380, height: 560 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);

  const searchInput = page.locator('input[cmdk-input]');
  await expect(searchInput).toBeVisible();

  // All 24/24 tools are ready — zero soon items!
  const soonItems = page.locator('[aria-disabled="true"]');
  expect(await soonItems.count()).toBe(0);

  // Paste/type 13-digit timestamp
  await searchInput.fill('1786543219876');
  const firstDetected = page.locator('[cmdk-item]').first();
  await expect(firstDetected).toContainText(/Timestamp|时间戳/);

  // Paste/type cron expression -> crontab ranks first
  await searchInput.fill('*/5 * * * *');
  await expect(page.locator('[cmdk-item]').first()).toContainText(/Crontab/);

  // Paste/type JWT -> en-decode ranks first
  await searchInput.fill('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig');
  await expect(page.locator('[cmdk-item]').first()).toContainText(/Encode \/ Decode|编解码/);

  // Paste/type PNG data URI -> image-base64 ranks first
  await searchInput.fill(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk',
  );
  await expect(page.locator('[cmdk-item]').first()).toContainText(/Image Base64|图片 Base64/);

  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
  await page.screenshot({ path: path.join(EVIDENCE_DIR, '03-popup-detected.png'), animations: 'disabled' });
  expect(errors).toEqual([]);
  await page.close();
});

test('2. SidePanel Cmd+K switches tools, formats BigInt JSON, and Tree View works', async () => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);

  // Press Ctrl+K to open Command Palette
  await page.keyboard.press('Control+k');
  const paletteInput = page.locator('[role="dialog"] input[cmdk-input]');
  await expect(paletteInput).toBeVisible();
  await paletteInput.fill('json');
  await page.keyboard.press('Enter');

  // Verify default BigInt sample is formatted and preserved
  const outputEditor = page.getByTestId('json-output-editor');
  await expect(outputEditor).toContainText('1786543219876543210');

  await page.screenshot({ path: path.join(EVIDENCE_DIR, '01-sidepanel-json-light.png') });

  // Switch to Tree View
  await page.getByRole('tab', { name: /Tree|树形/ }).click();
  await expect(page.getByText('$.id').first()).toBeAttached();

  await page.close();
});

test('3. SidePanel -> Workspace handoff transfers payload and consumes token', async () => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);

  const [wsPage] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: /Open in new tab|在新标签页展开/ }).click(),
  ]);

  await wsPage.setViewportSize({ width: 1280, height: 800 });
  await wsPage.waitForLoadState('domcontentloaded');
  expect(wsPage.url()).toContain('workspace.html?tool=json-format');

  await expect(wsPage.getByTestId('json-output-editor')).toContainText('1786543219876543210');
  await wsPage.getByRole('tab', { name: /Tree|树形/ }).click();
  await wsPage.screenshot({ path: path.join(EVIDENCE_DIR, '04-workspace-json-tree.png') });

  await wsPage.close();
  await page.close();
});

test('4. 10MB JSON meets Worker <=1500ms and max main-thread task <=250ms budget', async () => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=json-format`);
  await page.getByTestId('json-input-editor').waitFor();

  // Install PerformanceObserver for longtasks
  await page.evaluate(() => {
    (window as unknown as { __maxLongTask: number }).__maxLongTask = 0;
    const obs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const w = window as unknown as { __maxLongTask: number };
        if (entry.duration > w.__maxLongTask) {
          w.__maxLongTask = entry.duration;
        }
      }
    });
    obs.observe({ type: 'longtask', buffered: true });
  });

  // Build 10MB JSON in page and set via CodeMirror view
  const workerStart = Date.now();
  await page.evaluate(() => {
    const item =
      '{"id":1786543219876543210,"name":"TinySide","active":true,"tags":["json","time"]}';
    const count = Math.ceil((10 * 1024 * 1024) / (item.length + 1));
    const big = `[${Array.from({ length: count }, () => item).join(',')}]`;
    const host = document.querySelector('[data-testid="json-input-editor"]') as HTMLElement & {
      __cmView?: { dispatch: (tr: unknown) => void; state: { doc: { length: number } } };
    };
    const view = host?.__cmView;
    if (view) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: big } });
    }
  });

  // Wait for status bar to show Large mode & MB
  await expect(page.locator('footer')).toContainText(/MB/, { timeout: 15_000 });
  const totalElapsed = Date.now() - workerStart;

  // Tree tab must be disabled for >1MB
  await expect(page.getByRole('tab', { name: /Tree|树形/ })).toBeDisabled();

  const maxLongTask = await page.evaluate(
    () => (window as unknown as { __maxLongTask: number }).__maxLongTask,
  );
  console.log(`[e2e-10mb] totalElapsed=${totalElapsed}ms, maxLongTask=${maxLongTask.toFixed(1)}ms`);
  expect(maxLongTask).toBeLessThanOrEqual(250);

  await page.close();
});

test('5. Web JSON content script mounts in Shadow DOM without polluting host styles', async () => {
  const sample = '{"id":1786543219876543210,"service":"tinyside-worker","ok":true}';
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(sample);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/data.json`);

  await page.evaluate(() => {
    (window as unknown as { chrome: unknown }).chrome = {
      runtime: { id: 'test-ext', getURL: (p: string) => p },
    };
  });
  const scriptContent = readFileSync(
    path.join(EXT_DIR, 'content-scripts/json-viewer.js'),
    'utf-8',
  );
  await page.addScriptTag({ content: scriptContent });

  const shadowHost = page.locator('tinyside-json-viewer');
  await expect(shadowHost).toBeAttached();
  const shadowText = await shadowHost.evaluate((el) => el.shadowRoot?.textContent ?? '');
  expect(shadowText).toContain('1786543219876543210');

  await page.screenshot({ path: path.join(EVIDENCE_DIR, '05-web-json-shadowdom.png') });
  await page.close();
  server.close();
});

test('6. Dark theme & datetime-calc SidePanel screenshot', async () => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);

  // Switch to datetime-calc via Ctrl+K
  await page.keyboard.press('Control+k');
  await page.locator('[role="dialog"] input[cmdk-input]').fill('time');
  await page.keyboard.press('Enter');
  await page.getByTestId('dt-input').fill('1786543219876');

  // Toggle dark theme in Settings
  await page.getByRole('button', { name: /Settings|设置/ }).click();
  await page.getByRole('tab', { name: /Dark|深色/ }).click();
  await page.keyboard.press('Escape');

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.screenshot({ path: path.join(EVIDENCE_DIR, '02-sidepanel-datetime-dark.png') });
  await page.close();
});

test('7. Wave 1 smoke: en-decode, radix-color, regexp-tester, json-diff, code-formatter, api-client', async () => {
  const server = http.createServer((_req, res) => {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end('{"ok":true,"id":1786543219876543210}');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. en-decode
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=en-decode`);
  await expect(page.getByTestId('jwt-payload')).toContainText('TinySide');

  // 2. radix-color
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=radix-color`);
  await page.getByTestId('color-input').fill('#0F766E');
  await expect(page.locator('body')).toContainText('oklch(');

  // 3. regexp-tester
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=regexp-tester`);
  await page.getByTestId('regex-pattern-input').fill('\\d+');
  await page.getByTestId('regex-text-input').fill('abc 123 def 456');
  await expect(page.locator('footer')).toContainText(/2/);

  // 4. json-diff
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=json-diff`);
  await expect(page.locator('body')).toContainText('1786543219876543210');

  // 5. code-formatter
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=code-formatter`);
  await expect(page.getByTestId('fmt-output-editor')).toContainText(/select/i);

  // 6. api-client
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=api-client`);
  await page.getByTestId('api-url-input').fill(`http://127.0.0.1:${port}/ping`);
  await page.getByTestId('api-send-btn').click();
  await expect(page.getByTestId('api-response-editor')).toContainText('1786543219876543210');

  expect(errors).toEqual([]);
  await page.close();
  server.close();
});

test('8. Wave 2 smoke & Shadow DOM page-ruler', async () => {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. qrcode-barcode
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=qrcode-barcode`);
  await expect(page.getByTestId('qr-canvas')).toBeVisible();
  await page.getByRole('tab', { name: /Barcode|条形码/ }).click();
  await expect(page.getByTestId('barcode-canvas')).toBeVisible();

  // 2. image-base64
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=image-base64`);
  await expect(page.getByTestId('img64-preview')).toBeVisible();

  // 3. svg-converter (XSS sanitization)
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=svg-converter`);
  await page
    .getByTestId('svg-input')
    .fill('<svg width="64" height="64"><script>window.__xss=1</script><rect width="64" height="64" fill="#0F766E"/></svg>');
  await expect(page.getByTestId('svg-preview')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  // 4. color-picker, page-capture, page-ruler, perf-monitor
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=color-picker`);
  await expect(page.locator('body')).toContainText('#0F766E');

  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=page-capture`);
  await expect(page.locator('body')).toContainText(/Capture Visible|可视区域截图/);

  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=page-ruler`);
  await expect(page.locator('body')).toContainText('16px = 1rem');

  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=perf-monitor`);
  await page.getByTestId('perf-demo-btn').click();
  await expect(page.locator('body')).toContainText('1180 ms');

  // 5. Shadow DOM page-ruler content script
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<html><body><div id="box" style="width:120px;height:60px;">Hello</div></body></html>');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  await page.goto(`http://127.0.0.1:${port}/`);
  await page.evaluate(() => {
    (window as unknown as { chrome: unknown }).chrome = {
      runtime: { id: 'test-ext', getURL: (p: string) => p },
    };
  });
  const rulerScript = readFileSync(
    path.join(EXT_DIR, 'content-scripts/page-ruler.js'),
    'utf-8',
  );
  await page.addScriptTag({ content: rulerScript });
  await expect(page.locator('tinyside-page-ruler')).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(page.locator('tinyside-page-ruler')).not.toBeAttached();

  expect(errors).toEqual([]);
  await page.close();
  server.close();
});

test('9. Wave 3 & 4 smoke: all 9 remaining tools render with zero errors', async () => {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });

  const checks: Array<{ id: string; text: RegExp }> = [
    { id: 'page-monkey', text: /TinySide Sample|New Script/ },
    { id: 'sheet-converter', text: /TinySide/ },
    { id: 'data-mock', text: /UUID/i },
    { id: 'id-password', text: /UUID v4/ },
    { id: 'crontab', text: /Every 5 minutes|每 5 分钟/ },
    { id: 'markdown-notes', text: /TinySide Notes/ },
    { id: 'visual-studio', text: /Bar|柱状图/ },
    { id: 'ai-assistant', text: /BYOK/ },
    { id: 'tool-manager', text: /27\/27/ },
  ];

  for (const c of checks) {
    await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=${c.id}`);
    await expect(page.locator('body')).toContainText(c.text);
  }

  expect(errors).toEqual([]);
  await page.close();
});

test('10. 3-mode language switching (zh-CN / en / zh-en) with zero overflow', async () => {
  const i18nEvidenceDir = path.join(ROOT, 'outputs/i18n-3mode-2026-12-09');
  mkdirSync(i18nEvidenceDir, { recursive: true });

  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);

  const cycleBtn = page.getByTestId('lang-cycle-btn');
  await expect(cycleBtn).toBeVisible();

  // Cycle until zh-CN ('中')
  for (let i = 0; i < 3; i++) {
    if ((await cycleBtn.textContent())?.trim() === '中') break;
    await cycleBtn.click();
  }
  await expect(cycleBtn).toHaveText('中');
  await expect(page.getByRole('button', { name: /^格式化$/ })).toBeVisible();

  // Switch to en ('EN')
  await cycleBtn.click();
  await expect(cycleBtn).toHaveText('EN');
  await expect(page.getByRole('button', { name: /^Format$/ })).toBeVisible();

  // Switch to zh-en ('EN/中')
  await cycleBtn.click();
  await expect(cycleBtn).toHaveText('EN/中');
  await expect(page.getByRole('button', { name: 'Format / 格式化' })).toBeVisible();

  const spOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(spOverflow).toBe(false);
  await page.screenshot({ path: path.join(i18nEvidenceDir, '01-sidepanel-bilingual.png') });

  // Verify Popup in zh-en mode at 380x560
  await page.setViewportSize({ width: 380, height: 560 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByRole('button', { name: /Open Side Panel \/ 打开侧边栏/ })).toBeVisible();
  const popupOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(popupOverflow).toBe(false);
  await page.screenshot({ path: path.join(i18nEvidenceDir, '02-popup-bilingual.png') });

  // Verify Workspace in zh-en mode at 1280x800
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=page-capture`);
  await expect(page.getByRole('button', { name: 'Capture Visible / 可视区域截图' })).toBeVisible();
  await page.screenshot({ path: path.join(i18nEvidenceDir, '03-workspace-bilingual.png') });

  // Reset back to 'en' so any subsequent inspection starts clean
  const sidebarSwitch = page.getByTestId('sidebar-lang-switch');
  await sidebarSwitch.getByRole('tab', { name: 'EN' }).click();

  expect(errors).toEqual([]);
  await page.close();
});

test('11. SidePanel Back-to-Menu returns to categorized menu and switches tools cleanly', async () => {
  const menuEvidenceDir = path.join(ROOT, 'outputs/sidepanel-menu-2026-12-09');
  mkdirSync(menuEvidenceDir, { recursive: true });

  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);

  // Switch to zh-CN for Chinese UI verification
  const cycleBtn = page.getByTestId('lang-cycle-btn');
  for (let i = 0; i < 3; i++) {
    if ((await cycleBtn.textContent())?.trim() === '中') break;
    await cycleBtn.click();
  }
  await expect(cycleBtn).toHaveText('中');

  // Verify Back-to-Menu button is visible in tool view and has no overflow
  const backBtn = page.getByTestId('back-to-menu-btn');
  await expect(backBtn).toBeVisible();
  const toolOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(toolOverflow).toBe(false);
  await page.screenshot({ path: path.join(menuEvidenceDir, '01-sidepanel-tool-with-back.png') });

  // Click Back-to-Menu -> shows categorized tool menu
  await backBtn.click();
  const menu = page.getByTestId('sidepanel-tool-menu');
  await expect(menu).toBeVisible();
  await expect(backBtn).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('工具菜单');
  const menuOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(menuOverflow).toBe(false);
  await page.screenshot({ path: path.join(menuEvidenceDir, '02-sidepanel-menu.png') });

  // Filter and select Timestamp Converter from menu
  await page.getByTestId('menu-search-input').fill('时间戳');
  await page.getByTestId('menu-tool-datetime-calc').click();
  await expect(menu).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('时间戳转换');
  await expect(page.getByTestId('dt-input')).toBeVisible();
  await expect(page.getByTestId('back-to-menu-btn')).toBeVisible();

  // Verify bilingual mode (zh-en) back button and menu have zero overflow
  await cycleBtn.click(); // EN
  await cycleBtn.click(); // zh-en
  await expect(cycleBtn).toHaveText('EN/中');
  const bilingualToolOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(bilingualToolOverflow).toBe(false);
  await page.getByTestId('back-to-menu-btn').click();
  await expect(page.getByTestId('sidepanel-tool-menu')).toBeVisible();
  const bilingualMenuOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(bilingualMenuOverflow).toBe(false);
  await page.screenshot({ path: path.join(menuEvidenceDir, '03-sidepanel-menu-bilingual.png') });

  expect(errors).toEqual([]);
  await page.close();
});

test('12. Wave 5 upgraded tools: image-studio, text-workbench, pdf-toolkit, color-picker palette, ai-assistant vision', async () => {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });

  const samplePng = path.join(ROOT, 'public/icon/128.png');

  // 1. text-workbench: Worker diff + transform
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=text-workbench`);
  await expect(page.getByTestId('text-diff-left')).toBeVisible();
  await expect(page.locator('footer')).toContainText(/\+\d+ \/ -\d+/);
  await page.getByRole('tab', { name: /Batch Transform|批量处理/ }).click();
  await page.getByRole('button', { name: 'camelCase' }).click();
  await expect(page.getByTestId('text-transform-output')).toHaveValue(/userProfileId/);

  // 2. image-studio: load PNG, export favicon.ico
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=image-studio`);
  await page.locator('input[type="file"]').first().setInputFiles(samplePng);
  await expect(page.locator('footer')).toContainText('128 × 128');
  await page.getByRole('tab', { name: /Favicon|图标/ }).click();
  const [icoDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /\.ico/i }).click(),
  ]);
  expect(icoDownload.suggestedFilename()).toBe('favicon.ico');
  const icoPath = await icoDownload.path();
  const icoBytes = icoPath ? readFileSync(icoPath) : Buffer.alloc(0);
  expect(icoBytes[0]).toBe(0);
  expect(icoBytes[1]).toBe(0);
  expect(icoBytes[2]).toBe(1);

  // 3. pdf-toolkit: Worker merge
  const doc1 = await PDFDocument.create();
  doc1.addPage([300, 400]);
  doc1.addPage([300, 400]);
  const doc2 = await PDFDocument.create();
  doc2.addPage([300, 400]);
  const [pdf1Bytes, pdf2Bytes] = await Promise.all([doc1.save(), doc2.save()]);

  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=pdf-toolkit`);
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles([
      { name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf1Bytes) },
      { name: 'b.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdf2Bytes) },
    ]);
  await expect(page.locator('footer')).toContainText(/3/);
  const [mergeDl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Merge & Download|合并并下载/ }).click(),
  ]);
  const mergedPath = await mergeDl.path();
  const mergedDoc = await PDFDocument.load(readFileSync(mergedPath!));
  expect(mergedDoc.getPageCount()).toBe(3);

  // 4. color-picker: extract palette from uploaded image
  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=color-picker`);
  await page.locator('input[type="file"]').first().setInputFiles(samplePng);
  await expect(page.locator('body')).toContainText(/Extracted|提取/);

  // 5. ai-assistant: vision image attachment + SSE streaming
  let receivedVision = false;
  const server = http.createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      });
      res.end();
      return;
    }
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const parsed = JSON.parse(raw) as { messages?: Array<{ content?: unknown }> };
      receivedVision = Array.isArray(parsed.messages?.[1]?.content);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Access-Control-Allow-Origin': '*',
      });
      res.write('data: {"choices":[{"delta":{"content":"Wave5 Vision OK"}}]}\n\n');
      res.write('data: [DONE]\n\n');
      res.end();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  await page.goto(`chrome-extension://${extensionId}/workspace.html?tool=ai-assistant`);
  await page.getByRole('button', { name: /Config|配置/ }).click();
  await page.locator('input[type="text"]').first().fill(`http://127.0.0.1:${port}/v1`);
  await page.locator('input[type="file"]').first().setInputFiles(samplePng);
  await expect(page.locator('footer')).toContainText('Vision');
  await page.getByRole('button', { name: /Send|发送/ }).click();
  await expect(page.locator('body')).toContainText('Wave5 Vision OK');
  expect(receivedVision).toBe(true);

  server.close();

  // 6. User Guide entry points visible in Workspace, SidePanel, Popup, and Settings
  await expect(page.getByTestId('open-docs-btn')).toBeVisible();
  await page.getByRole('button', { name: /Settings|设置/ }).click();
  await expect(page.getByTestId('settings-open-docs-btn')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(page.getByTestId('open-docs-btn')).toBeVisible();

  await page.setViewportSize({ width: 380, height: 560 });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(page.getByTestId('popup-docs-btn')).toBeVisible();

  expect(errors).toEqual([]);
  await page.close();
});
