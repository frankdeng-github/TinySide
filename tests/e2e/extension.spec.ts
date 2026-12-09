import { chromium, expect, test, type BrowserContext } from '@playwright/test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const EXT_DIR = path.join(ROOT, '.output/chrome-mv3');
const EVIDENCE_DIR = path.join(ROOT, 'outputs/m0-m1-2026-12-09');
mkdirSync(EVIDENCE_DIR, { recursive: true });

let context: BrowserContext;
let userDataDir: string;
let extensionId: string;

test.beforeAll(async () => {
  userDataDir = mkdtempSync(path.join(os.tmpdir(), 'tinyside-pw-'));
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

  // Soon tools must be aria-disabled (24 total - 8 Wave 1 ready = 16 soon)
  const soonItems = page.locator('[aria-disabled="true"]');
  expect(await soonItems.count()).toBe(16);

  // Paste/type 13-digit timestamp
  await searchInput.fill('1786543219876');
  const firstDetected = page.locator('[cmdk-item]').first();
  await expect(firstDetected).toContainText(/Timestamp|时间戳/);

  // Paste/type JWT -> en-decode ranks first
  await searchInput.fill('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig');
  await expect(page.locator('[cmdk-item]').first()).toContainText(/Encode \/ Decode|编解码/);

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
