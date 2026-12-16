import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { I18nProvider, resolveLocale, useT } from '@/src/core/i18n';
import { sendMessage } from '@/src/core/messaging/protocol';
import { getCatalog, getPlugin, isToolReady } from '@/src/core/plugin/registry';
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
import { ToolMenu } from '@/src/core/ui/ToolMenu';
import { ToolShell } from '@/src/core/ui/ToolShell';

function SidePanelInner({
  settings,
  onUpdateSettings,
}: {
  settings: Settings;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
}) {
  const { t } = useT();
  const initialTool: ToolId = isToolReady(settings.lastToolId) ? settings.lastToolId : 'json-format';
  const [activeToolId, setActiveToolId] = useState<ToolId>(initialTool);
  const [view, setView] = useState<'tool' | 'menu'>('tool');
  const [initialInput, setInitialInput] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<ToolStatus | null>(null);
  const latestInputRef = useRef<string>('');

  const readyToolCount = useMemo(() => {
    const disabledSet = new Set(settings.disabledTools);
    return getCatalog().filter(
      (c) => c.status === 'ready' && (c.id === 'tool-manager' || !disabledSet.has(c.id)),
    ).length;
  }, [settings.disabledTools]);

  useEffect(() => {
    const applyPending = async (pending: { toolId: string; handoffToken?: string } | null) => {
      if (!pending || !isToolReady(pending.toolId)) return;
      if (pending.handoffToken) {
        const record = await consumeHandoff(pending.handoffToken);
        if (record) {
          setInitialInput(record.payload);
          latestInputRef.current = record.payload;
        }
      }
      setActiveToolId(pending.toolId);
      setView('tool');
      await pendingToolStorage.setValue(null);
    };

    void pendingToolStorage.getValue().then(applyPending);
    return pendingToolStorage.watch((next) => {
      void applyPending(next);
    });
  }, []);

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
    setView('tool');
    void onUpdateSettings({ lastToolId: toolId });
  };

  const handleSwitchMode = async () => {
    let handoffToken: string | undefined;
    if (latestInputRef.current) {
      handoffToken = await createHandoff(activeToolId, latestInputRef.current);
    }
    try {
      await sendMessage('openWorkspace', { toolId: activeToolId, handoffToken });
    } catch {
      const params = new URLSearchParams({ tool: activeToolId });
      if (handoffToken) params.set('h', handoffToken);
      window.open(chrome.runtime.getURL(`/workspace.html?${params.toString()}`), '_blank');
    }
  };

  const isMenuOpen = view === 'menu';

  return (
    <ToolShell
      mode="sidepanel"
      activeToolId={activeToolId}
      isMenuOpen={isMenuOpen}
      onBackToMenu={() => setView('menu')}
      status={
        isMenuOpen
          ? { kind: 'idle', label: `${readyToolCount} ${t('menuStatusReady')}` }
          : (status ?? { kind: 'idle', label: t('json.status.idle') })
      }
      settings={settings}
      onUpdateSettings={onUpdateSettings}
      onSelectTool={handleSelectTool}
      onSwitchMode={() => void handleSwitchMode()}
    >
      {isMenuOpen ? (
        <ToolMenu
          activeToolId={activeToolId}
          settings={settings}
          onSelectTool={handleSelectTool}
        />
      ) : (
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center text-[12px] text-[var(--text-tertiary)]">
              {t('loadingTool')}
            </div>
          }
        >
          {LazyTool ? (
            <LazyTool
              key={`${activeToolId}-${initialInput !== undefined ? 'with-input' : 'default'}`}
              mode="sidepanel"
              initialInput={initialInput}
              onStatus={setStatus}
              onInputChange={(val) => {
                latestInputRef.current = val;
              }}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center text-[12px] text-[var(--text-tertiary)]">
              {t('noToolsFound')}
            </div>
          )}
        </Suspense>
      )}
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
        <SidePanelInner settings={settings} onUpdateSettings={handleUpdateSettings} />
      </I18nProvider>
    </ThemeProvider>
  );
}
