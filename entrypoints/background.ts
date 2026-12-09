import { resolveLocale, type LocaleSetting } from '@/src/core/i18n/locale';
import { translate } from '@/src/core/i18n/translate';
import { classifyTabError, isRestrictedUrl, type TabErrorCode } from '@/src/core/i18n/tabError';
import {
  onMessage,
  sendMessage,
  type CaptureSlice,
  type PagePerfSnapshot,
} from '@/src/core/messaging/protocol';
import { createHandoff, gcHandoffs } from '@/src/core/storage/db';
import { pendingToolStorage, settingsStorage } from '@/src/core/storage/settings';

const JSON_VIEWER_SCRIPT_ID = 'tinyside-json-viewer';

async function applyIconAction(iconAction: 'popup' | 'sidepanel') {
  try {
    await chrome.sidePanel.setPanelBehavior({
      openPanelOnActionClick: iconAction === 'sidepanel',
    });
    await chrome.action.setPopup({
      popup: iconAction === 'popup' ? 'popup.html' : '',
    });
  } catch {
    // Ignore in environments where sidePanel API is unavailable
  }
}

async function applyJsonAutoView(enabled: boolean, origins: string[]) {
  try {
    await chrome.scripting.unregisterContentScripts({ ids: [JSON_VIEWER_SCRIPT_ID] });
  } catch {
    // Not registered yet
  }

  if (!enabled || origins.length === 0) {
    return { registered: false, count: 0 };
  }

  const granted = await chrome.permissions.getAll();
  const grantedSet = new Set(granted.origins ?? []);
  const validOrigins = origins.filter((o) => grantedSet.has(o));
  if (validOrigins.length === 0) {
    return { registered: false, count: 0 };
  }

  await chrome.scripting.registerContentScripts([
    {
      id: JSON_VIEWER_SCRIPT_ID,
      js: ['content-scripts/json-viewer.js'],
      matches: validOrigins,
      runAt: 'document_end',
    },
  ]);

  return { registered: true, count: validOrigins.length };
}

async function ensureOffscreenDocument() {
  try {
    const hasDoc = await chrome.offscreen.hasDocument();
    if (hasDoc) return;
  } catch {
    // Fallback to createDocument
  }
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: [chrome.offscreen.Reason.BLOBS],
    justification: 'Stitch scrolling screenshot slices onto a Canvas.',
  });
  for (let i = 0; i < 10; i++) {
    try {
      const pong = await sendMessage('pingOffscreen', undefined);
      if (pong?.ok) return;
    } catch {
      // Wait for offscreen document script initialization
    }
    await new Promise((r) => setTimeout(r, 50));
  }
}

async function getActiveLocale() {
  const settings = await settingsStorage.getValue();
  return resolveLocale(settings.locale);
}

async function formatTabError(err: unknown): Promise<{ ok: false; error: string; errorCode: TabErrorCode }> {
  const locale = await getActiveLocale();
  const code = classifyTabError(err);
  if (code === 'restricted') {
    return { ok: false, error: translate(locale, 'err.restrictedPage'), errorCode: code };
  }
  if (code === 'permission') {
    return { ok: false, error: translate(locale, 'err.needPagePermission'), errorCode: code };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : String(err),
    errorCode: 'unknown',
  };
}

async function checkTabAccessible(
  tab?: chrome.tabs.Tab,
): Promise<{ ok: false; error: string; errorCode: TabErrorCode } | null> {
  const locale = await getActiveLocale();
  if (!tab?.id) {
    return { ok: false, error: translate(locale, 'err.noActiveTab'), errorCode: 'noTab' };
  }
  if (isRestrictedUrl(tab.url)) {
    return { ok: false, error: translate(locale, 'err.restrictedPage'), errorCode: 'restricted' };
  }
  return null;
}

export default defineBackground(() => {
  // Synchronous top-level listeners (MV3 requirement)
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === 'open-side-panel' && tab?.windowId !== undefined) {
      // Call synchronously without preceding await to preserve user gesture
      void chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
    }
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'tinyside-format-json') {
      const windowId = tab?.windowId;
      if (windowId !== undefined) {
        void chrome.sidePanel.open({ windowId }).catch(() => {});
      }
      const selection = info.selectionText?.trim();
      if (selection) {
        void (async () => {
          const token = await createHandoff('json-format', selection);
          await pendingToolStorage.setValue({
            toolId: 'json-format',
            handoffToken: token,
            ts: Date.now(),
          });
        })();
      }
    }
  });

  const syncContextMenu = (localeSetting: LocaleSetting) => {
    try {
      const title = translate(resolveLocale(localeSetting), 'ctx.formatJson');
      chrome.contextMenus.update('tinyside-format-json', { title }, () => {
        if (chrome.runtime.lastError) {
          chrome.contextMenus.create(
            {
              id: 'tinyside-format-json',
              title,
              contexts: ['selection'],
            },
            () => {
              void chrome.runtime.lastError;
            },
          );
        }
      });
    } catch {
      // Ignore context menu errors
    }
  };

  const init = async () => {
    try {
      const settings = await settingsStorage.getValue();
      syncContextMenu(settings.locale);
      await applyIconAction(settings.iconAction);
      await applyJsonAutoView(settings.jsonAutoView.enabled, settings.jsonAutoView.origins);
      await gcHandoffs();
    } catch {
      // Ignore startup initialization errors
    }
  };

  settingsStorage.watch((next) => {
    if (next) {
      syncContextMenu(next.locale);
    }
  });

  chrome.runtime.onInstalled.addListener(() => {
    void init();
  });

  chrome.runtime.onStartup.addListener(() => {
    void init();
  });

  onMessage('openWorkspace', async ({ data }) => {
    const params = new URLSearchParams({ tool: data.toolId });
    if (data.handoffToken) {
      params.set('h', data.handoffToken);
    }
    await chrome.tabs.create({
      url: chrome.runtime.getURL(`/workspace.html?${params.toString()}`),
    });
  });

  onMessage('syncIconAction', async ({ data }) => {
    await applyIconAction(data.iconAction);
  });

  onMessage('syncJsonAutoView', async ({ data }) => {
    return applyJsonAutoView(data.enabled, data.origins);
  });

  onMessage('formatActiveTabJson', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const blocked = await checkTabAccessible(tab);
      if (blocked) return blocked;
      await chrome.scripting.executeScript({
        target: { tabId: tab!.id! },
        files: ['content-scripts/json-viewer.js'],
      });
      return { ok: true };
    } catch (err) {
      return formatTabError(err);
    }
  });

  onMessage('captureVisibleTab', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab?.windowId === undefined) {
        const locale = await getActiveLocale();
        return { ok: false, error: translate(locale, 'err.noActiveTab'), errorCode: 'noTab' as const };
      }
      const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
      return { ok: true, dataUrl };
    } catch (err) {
      return formatTabError(err);
    }
  });

  onMessage('captureFullPage', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const blocked = await checkTabAccessible(tab);
      if (blocked) return blocked;
      if (!tab?.id || tab.windowId === undefined) return { ok: false, error: 'No active tab', errorCode: 'noTab' as const };

      const metricsRes = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => ({
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          clientWidth: document.documentElement.clientWidth,
          clientHeight: document.documentElement.clientHeight,
          dpr: window.devicePixelRatio || 1,
          origY: window.scrollY,
        }),
      });
      const metrics = metricsRes[0]?.result;
      if (!metrics) return { ok: false, error: 'Failed to read page metrics' };

      const maxHeight = Math.min(metrics.scrollHeight, metrics.clientHeight * 15);
      const offsets: number[] = [];
      for (let y = 0; y < maxHeight; y += metrics.clientHeight) {
        offsets.push(Math.min(y, Math.max(0, maxHeight - metrics.clientHeight)));
      }
      const uniqueOffsets = Array.from(new Set(offsets));
      const slices: CaptureSlice[] = [];

      for (const targetY of uniqueOffsets) {
        const scrollRes = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: (yPos: number) => {
            window.scrollTo(0, yPos);
            return window.scrollY;
          },
          args: [targetY],
        });
        const actualY = scrollRes[0]?.result;
        await new Promise((r) => setTimeout(r, 550));
        const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
        slices.push({
          dataUrl,
          y: actualY ?? targetY,
          viewportHeight: metrics.clientHeight,
        });
      }

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (origY: number) => window.scrollTo(0, origY),
        args: [metrics.origY],
      });

      await ensureOffscreenDocument();
      const stitched = await sendMessage('stitchCaptureOffscreen', {
        width: metrics.clientWidth,
        height: maxHeight,
        dpr: metrics.dpr,
        slices,
      });
      if (!stitched.ok) return stitched;

      return {
        ok: true,
        dataUrl: stitched.dataUrl,
        width: metrics.clientWidth,
        height: maxHeight,
        slices: slices.length,
      };
    } catch (err) {
      return formatTabError(err);
    }
  });

  onMessage('togglePageRuler', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const blocked = await checkTabAccessible(tab);
      if (blocked) return blocked;
      await chrome.scripting.executeScript({
        target: { tabId: tab!.id! },
        files: ['content-scripts/page-ruler.js'],
      });
      return { ok: true };
    } catch (err) {
      return formatTabError(err);
    }
  });

  onMessage('collectPagePerf', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const blocked = await checkTabAccessible(tab);
      if (blocked) return blocked;
      const perfRes = await chrome.scripting.executeScript({
        target: { tabId: tab!.id! },
        func: (): PagePerfSnapshot => {
          const nav = performance.getEntriesByType('navigation')[0] as
            | PerformanceNavigationTiming
            | undefined;
          const paints = performance.getEntriesByType('paint');
          const fcpEntry = paints.find((p) => p.name === 'first-contentful-paint');
          const lcpEntries = performance.getEntriesByType('largest-contentful-paint');
          const lcpEntry = lcpEntries[lcpEntries.length - 1];
          const clsEntries = performance.getEntriesByType('layout-shift') as Array<
            PerformanceEntry & { value?: number; hadRecentInput?: boolean }
          >;
          const cls = clsEntries.reduce(
            (sum, e) => (!e.hadRecentInput && e.value ? sum + e.value : sum),
            0,
          );
          const longTasks = performance.getEntriesByType('longtask');
          const resources = (
            performance.getEntriesByType('resource') as PerformanceResourceTiming[]
          )
            .map((r) => ({
              name: r.name,
              initiatorType: r.initiatorType || 'other',
              duration: Math.round(r.duration),
              transferSize: r.transferSize || 0,
            }))
            .sort((a, b) => b.duration - a.duration)
            .slice(0, 50);

          const dns = nav ? Math.max(0, nav.domainLookupEnd - nav.domainLookupStart) : 0;
          const tcp = nav ? Math.max(0, nav.connectEnd - nav.connectStart) : 0;
          const tls =
            nav && nav.secureConnectionStart > 0
              ? Math.max(0, nav.connectEnd - nav.secureConnectionStart)
              : 0;
          const ttfb = nav ? Math.max(0, nav.responseStart - nav.requestStart) : 0;
          const download = nav ? Math.max(0, nav.responseEnd - nav.responseStart) : 0;
          const domParse = nav ? Math.max(0, nav.domInteractive - nav.responseEnd) : 0;
          const load = nav ? Math.max(0, nav.loadEventEnd - nav.domContentLoadedEventEnd) : 0;
          const total = nav ? Math.max(0, nav.loadEventEnd || nav.domComplete) : 0;

          const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
          return {
            url: location.href,
            ttfb: Math.round(ttfb),
            fcp: fcpEntry ? Math.round(fcpEntry.startTime) : null,
            lcp: lcpEntry ? Math.round(lcpEntry.startTime) : null,
            cls: Number(cls.toFixed(4)),
            longTaskCount: longTasks.length,
            navigation: {
              dns: Math.round(dns),
              tcp: Math.round(tcp),
              tls: Math.round(tls),
              ttfb: Math.round(ttfb),
              download: Math.round(download),
              domParse: Math.round(domParse),
              load: Math.round(load),
              total: Math.round(total),
            },
            resources,
            memoryUsedMB: mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)) : undefined,
          };
        },
      });
      const result = perfRes[0]?.result;
      if (!result) return { ok: false, error: 'Failed to collect performance metrics' };
      return { ok: true, data: result };
    } catch (err) {
      return formatTabError(err);
    }
  });

  onMessage('syncUserscripts', async ({ data }) => {
    try {
      await chrome.userScripts.getScripts();
    } catch {
      return {
        ok: false,
        registered: 0,
        needsUserScriptsToggle: true,
        error: 'Enable "Allow User Scripts" / Developer Mode in chrome://extensions',
      };
    }

    try {
      const existing = await chrome.userScripts.getScripts();
      const tsIds = existing.map((s) => s.id).filter((id) => id.startsWith('tinyside-'));
      if (tsIds.length > 0) {
        await chrome.userScripts.unregister({ ids: tsIds });
      }

      const toRegister = data.scripts
        .filter((s) => s.enabled && s.matches.length > 0 && s.code.trim())
        .map((s) => ({
          id: `tinyside-${s.id}`,
          matches: s.matches,
          runAt: s.runAt,
          js: [{ code: s.code }],
        }));

      if (toRegister.length > 0) {
        await chrome.userScripts.register(toRegister);
      }
      return { ok: true, registered: toRegister.length };
    } catch (err) {
      return { ok: false, registered: 0, error: err instanceof Error ? err.message : String(err) };
    }
  });

  onMessage('getActiveTabSelection', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const blocked = await checkTabAccessible(tab);
      if (blocked) return blocked;
      const res = await chrome.scripting.executeScript({
        target: { tabId: tab!.id! },
        func: () => ({
          text: window.getSelection()?.toString() ?? '',
          url: location.href,
          title: document.title,
        }),
      });
      const val = res[0]?.result;
      return { ok: true, text: val?.text ?? '', url: val?.url ?? '', title: val?.title ?? '' };
    } catch (err) {
      return formatTabError(err);
    }
  });
});
