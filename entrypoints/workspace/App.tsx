import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { I18nProvider, resolveLocale, useT } from '@/src/core/i18n';
import { getPlugin, isToolReady } from '@/src/core/plugin/registry';
import type { ToolId, ToolStatus, ToolViewProps } from '@/src/core/plugin/types';
import { consumeHandoff, createHandoff } from '@/src/core/storage/db';
import {
  DEFAULT_SETTINGS,
  parseSettings,
  pendingToolStorage,
  settingsStorage,
  type Settings,
} from '@/src/core/storage/settings';
import { ThemeProvider } from '@/src/core/ui/ThemeProvider';
import { ToolShell } from '@/src/core/ui/ToolShell';

function WorkspaceInner({
  settings,
  onUpdateSettings,
}: {
  settings: Settings;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
}) {
  const { t } = useT();
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const urlTool = params.get('tool');
  const initialTool: ToolId =
    urlTool && isToolReady(urlTool)
      ? urlTool
      : isToolReady(settings.lastToolId)
        ? settings.lastToolId
        : 'json-format';

  const [activeToolId, setActiveToolId] = useState<ToolId>(initialTool);
  const [initialInput, setInitialInput] = useState<string | undefined>(undefined);
  const [handoffReady, setHandoffReady] = useState(() => !params.get('h'));
  const [status, setStatus] = useState<ToolStatus | null>(null);
  const [windowId, setWindowId] = useState<number | undefined>(undefined);
  const latestInputRef = useRef<string>('');

  useEffect(() => {
    chrome.windows?.getCurrent?.().then((win) => {
      if (win?.id !== undefined) setWindowId(win.id);
    });
  }, []);

  useEffect(() => {
    const token = params.get('h');
    if (!token) return;
    void (async () => {
      const record = await consumeHandoff(token);
      if (record) {
        setInitialInput(record.payload);
        latestInputRef.current = record.payload;
        if (isToolReady(record.toolId)) {
          setActiveToolId(record.toolId);
        }
      }
      setHandoffReady(true);
    })();
  }, [params]);

  const LazyTool = useMemo(() => {
    const plugin = getPlugin(activeToolId);
    if (!plugin) return null;
    return React.lazy(plugin.loadComponent) as React.LazyExoticComponent<
      React.ComponentType<ToolViewProps>
    >;
  }, [activeToolId]);

  const handleSelectTool = (toolId: ToolId, nextInput?: string) => {
    setInitialInput(nextInput);
    latestInputRef.current = nextInput ?? '';
    setActiveToolId(toolId);
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('tool', toolId);
    nextUrl.searchParams.delete('h');
    window.history.replaceState(null, '', nextUrl.toString());
    void onUpdateSettings({ lastToolId: toolId });
  };

  const handleSwitchMode = () => {
    // Call sidePanel.open synchronously BEFORE any await to preserve user gesture
    if (windowId !== undefined && chrome.sidePanel?.open) {
      void chrome.sidePanel.open({ windowId }).catch(() => {});
    }
    void (async () => {
      let handoffToken: string | undefined;
      if (latestInputRef.current) {
        handoffToken = await createHandoff(activeToolId, latestInputRef.current);
      }
      await pendingToolStorage.setValue({
        toolId: activeToolId,
        handoffToken,
        ts: Date.now(),
      });
    })();
  };

  return (
    <ToolShell
      mode="workspace"
      activeToolId={activeToolId}
      status={status ?? { kind: 'idle', label: t('json.status.idle') }}
      settings={settings}
      onUpdateSettings={onUpdateSettings}
      onSelectTool={handleSelectTool}
      onSwitchMode={handleSwitchMode}
    >
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center text-[12px] text-[var(--text-tertiary)]">
            {t('loadingTool')}
          </div>
        }
      >
        {handoffReady && LazyTool ? (
          <LazyTool
            key={`${activeToolId}-${initialInput !== undefined ? 'with-input' : 'default'}`}
            mode="workspace"
            initialInput={initialInput}
            onStatus={setStatus}
            onInputChange={(val) => {
              latestInputRef.current = val;
            }}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center text-[12px] text-[var(--text-tertiary)]">
            {t('loadingTool')}
          </div>
        )}
      </Suspense>
    </ToolShell>
  );
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    void settingsStorage.getValue().then((v) => setSettings(parseSettings(v)));
    return settingsStorage.watch((next) => {
      if (next) setSettings(parseSettings(next));
    });
  }, []);

  const handleUpdateSettings = async (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    await settingsStorage.setValue(next);
  };

  const locale = resolveLocale(settings.locale);

  return (
    <ThemeProvider theme={settings.theme}>
      <I18nProvider locale={locale}>
        <WorkspaceInner settings={settings} onUpdateSettings={handleUpdateSettings} />
      </I18nProvider>
    </ThemeProvider>
  );
}
