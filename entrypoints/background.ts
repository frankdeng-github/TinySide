import { onMessage } from '@/src/core/messaging/protocol';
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

export default defineBackground(() => {
  // Synchronous top-level listeners (MV3 requirement)
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === 'open-side-panel' && tab?.windowId !== undefined) {
      // Call synchronously without preceding await to preserve user gesture
      void chrome.sidePanel.open({ windowId: tab.windowId });
    }
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'tinyside-format-json') {
      const windowId = tab?.windowId;
      if (windowId !== undefined) {
        void chrome.sidePanel.open({ windowId });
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

  const init = async () => {
    try {
      await chrome.contextMenus.removeAll();
      chrome.contextMenus.create({
        id: 'tinyside-format-json',
        title: chrome.i18n.getMessage('ctxFormatJson') || 'Format JSON in TinySide',
        contexts: ['selection'],
      });
    } catch {
      // Ignore context menu errors
    }

    const settings = await settingsStorage.getValue();
    await applyIconAction(settings.iconAction);
    await applyJsonAutoView(settings.jsonAutoView.enabled, settings.jsonAutoView.origins);
    await gcHandoffs();
  };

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
      if (!tab?.id) return { ok: false, error: 'No active tab' };
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content-scripts/json-viewer.js'],
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  });
});
