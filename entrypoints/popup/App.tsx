import { Command } from 'cmdk';
import {
  BookOpen,
  ClipboardPaste,
  CornerDownLeft,
  PanelRight,
  Search,
  Settings as SettingsIcon,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { I18nProvider, resolveLocale, useT } from '@/src/core/i18n';
import { CATEGORY_DOT_MAP } from '@/src/core/plugin/catalog';
import { rankDetections } from '@/src/core/plugin/detect';
import { getCatalog } from '@/src/core/plugin/registry';
import type { ToolId } from '@/src/core/plugin/types';
import { createHandoff } from '@/src/core/storage/db';
import {
  DEFAULT_SETTINGS,
  parseSettings,
  pendingToolStorage,
  settingsStorage,
  type Settings,
} from '@/src/core/storage/settings';
import { cn } from '@/src/core/ui/cn';
import { openDocsGuide } from '@/src/core/ui/docsLink';
import { Badge, Button, Kbd, SegmentedControl } from '@/src/core/ui/primitives';
import { SettingsSheet } from '@/src/core/ui/SettingsSheet';
import { resolveTheme, ThemeProvider } from '@/src/core/ui/ThemeProvider';
import { ToolIcon } from '@/src/core/ui/ToolIcon';

function PopupInner({
  settings,
  onUpdateSettings,
}: {
  settings: Settings;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
}) {
  const { t, locale, pair } = useT();
  const [query, setQuery] = useState('');
  const [pastedPayload, setPastedPayload] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [windowId, setWindowId] = useState<number | undefined>(undefined);

  useEffect(() => {
    chrome.windows?.getCurrent?.().then((win) => {
      if (win?.id !== undefined) setWindowId(win.id);
    });
  }, []);

  const catalog = useMemo(() => {
    const disabledSet = new Set(settings.disabledTools);
    return getCatalog().filter((c) => c.id === 'tool-manager' || !disabledSet.has(c.id));
  }, [settings.disabledTools]);
  const readyTools = useMemo(() => catalog.filter((c) => c.status === 'ready'), [catalog]);
  const soonTools = useMemo(() => catalog.filter((c) => c.status === 'soon'), [catalog]);
  const favoriteTools = useMemo(
    () =>
      readyTools.filter((item) => settings.favorites.includes(item.id)),
    [readyTools, settings.favorites],
  );

  const detections = useMemo(() => {
    const source = pastedPayload ?? query;
    if (!source.trim()) return [];
    return rankDetections(source, readyTools);
  }, [pastedPayload, query, readyTools]);

  const openInSidePanel = (toolId?: ToolId, initialInput?: string) => {
    // Call sidePanel.open synchronously BEFORE any await to preserve user gesture
    if (windowId !== undefined && chrome.sidePanel?.open) {
      void chrome.sidePanel.open({ windowId }).catch(() => {});
    }

    void (async () => {
      if (toolId) {
        let handoffToken: string | undefined;
        if (initialInput !== undefined) {
          handoffToken = await createHandoff(toolId, initialInput);
        }
        await pendingToolStorage.setValue({
          toolId,
          handoffToken,
          ts: Date.now(),
        });
      }
      window.close();
    })();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    if (text && text.trim()) {
      setPastedPayload(text);
    }
  };

  const handleReadClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.info(t('clipboardEmpty'));
        return;
      }
      setPastedPayload(text);
      setQuery(text.slice(0, 60));
    } catch {
      toast.error(t('clipboardDenied'));
    }
  };

  const resolvedTheme = resolveTheme(settings.theme);

  return (
    <div className="flex h-[560px] w-[380px] flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Command shouldFilter={!pastedPayload && detections.length === 0} className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
          <Search size={15} className="shrink-0 text-[var(--text-tertiary)]" />
          <Command.Input
            autoFocus
            value={query}
            onValueChange={(v) => {
              setQuery(v);
              if (!v) setPastedPayload(null);
            }}
            onPaste={handlePaste}
            placeholder={t('searchToolsPlaceholder')}
            className="h-full w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
          <Button
            variant="ghost"
            size="xs"
            onClick={handleReadClipboard}
            title={t('readClipboard')}
            aria-label={t('readClipboard')}
          >
            <ClipboardPaste size={13} />
          </Button>
          <Kbd>Esc</Kbd>
        </div>

        <Command.List className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2.5">
          <Command.Empty className="py-6 text-center text-[12px] text-[var(--text-tertiary)]">
            {t('noToolsFound')}
          </Command.Empty>

          {detections.length > 0 && (
            <Command.Group
              heading={t('detected')}
              className="text-[11px] font-medium text-[var(--text-tertiary)] [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
            >
              <div className="overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
                {detections.map((d, idx) => {
                  const item = readyTools.find((c) => c.id === d.toolId);
                  if (!item) return null;
                  const payload = pastedPayload ?? query;
                  return (
                    <Command.Item
                      key={`det-${d.toolId}`}
                      value={`det-${d.toolId}`}
                      onSelect={() => openInSidePanel(d.toolId, payload)}
                      className={cn(
                        'flex h-8 cursor-pointer items-center justify-between rounded-[6px] px-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)]',
                        idx === 0 && 'bg-[var(--accent-soft)]',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <ToolIcon name={item.icon} className="shrink-0 text-[var(--accent)]" />
                        <span className="truncate font-medium">
                          {t(`tool.${item.id}.name` as Parameters<typeof t>[0])}
                        </span>
                        {d.preview && (
                          <span className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                            {d.preview}
                          </span>
                        )}
                      </div>
                      <CornerDownLeft size={13} className="shrink-0 text-[var(--accent)]" />
                    </Command.Item>
                  );
                })}
              </div>
            </Command.Group>
          )}

          {!query && !pastedPayload && favoriteTools.length > 0 && (
            <section className="space-y-1.5">
              <div className="px-1 text-[11px] font-medium text-[var(--text-tertiary)]">
                {t('favorites')}
              </div>
              <div className={cn('grid gap-1.5', locale === 'zh-en' ? 'grid-cols-2' : 'grid-cols-4')}>
                {favoriteTools.map((item) => {
                  const nameKey = `tool.${item.id}.name` as Parameters<typeof t>[0];
                  const { zh, en } = pair(nameKey);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openInSidePanel(item.id)}
                      className={cn(
                        'ts-pressable flex cursor-pointer items-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 hover:bg-[var(--bg-muted)]',
                        locale === 'zh-en'
                          ? 'h-[54px] flex-row justify-start gap-2 text-left'
                          : 'h-[68px] flex-col justify-center gap-1.5 text-center',
                      )}
                    >
                      <ToolIcon name={item.icon} className="shrink-0 text-[var(--accent)]" />
                      {locale === 'zh-en' ? (
                        <div className="flex min-w-0 flex-col leading-tight">
                          <span className="truncate text-[11px] font-medium text-[var(--text-primary)]">
                            {en}
                          </span>
                          <span className="truncate text-[10px] text-[var(--text-tertiary)]">
                            {zh}
                          </span>
                        </div>
                      ) : (
                        <span className="line-clamp-1 w-full text-[11px] font-medium text-[var(--text-primary)]">
                          {t(nameKey)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <Command.Group
            heading={t('allTools')}
            className="text-[11px] font-medium text-[var(--text-tertiary)] [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
          >
            <div className="overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
              {readyTools.map((item) => {
                const nameKey = `tool.${item.id}.name` as Parameters<typeof t>[0];
                const { zh, en } = pair(nameKey);
                return (
                  <Command.Item
                    key={item.id}
                    value={`${item.id} ${zh} ${en}`}
                    onSelect={() => openInSidePanel(item.id)}
                    className="flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2 py-1 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--bg-muted)]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: CATEGORY_DOT_MAP[item.category] }}
                      />
                      <ToolIcon name={item.icon} className="shrink-0 text-[var(--text-secondary)]" />
                      {locale === 'zh-en' ? (
                        <div className="flex min-w-0 flex-col leading-tight">
                          <span className="truncate text-[12px] font-medium">{en}</span>
                          <span className="truncate text-[10px] text-[var(--text-tertiary)]">{zh}</span>
                        </div>
                      ) : (
                        <span className="truncate">{t(nameKey)}</span>
                      )}
                    </div>
                    <span className="shrink-0 text-[11px] text-[var(--text-tertiary)]">
                      {t(`cat.${item.category}` as Parameters<typeof t>[0])}
                    </span>
                  </Command.Item>
                );
              })}

              {soonTools.map((item) => (
                <div
                  key={item.id}
                  aria-disabled="true"
                  className="flex h-8 cursor-not-allowed items-center justify-between rounded-[6px] px-2 text-[13px] text-[var(--text-tertiary)] opacity-60"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full opacity-50"
                      style={{ backgroundColor: CATEGORY_DOT_MAP[item.category] }}
                    />
                    <ToolIcon name={item.icon} className="shrink-0 text-[var(--text-tertiary)]" />
                    <span className="truncate">
                      {t(`tool.${item.id}.name` as Parameters<typeof t>[0])}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[var(--text-tertiary)]">
                      {t(`cat.${item.category}` as Parameters<typeof t>[0])}
                    </span>
                    <Badge>{t('soon')}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </Command.Group>
        </Command.List>
      </Command>

      <footer className="flex h-11 shrink-0 items-center justify-between gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Button variant="primary" size="sm" onClick={() => openInSidePanel()} className="truncate">
            <PanelRight size={14} className="shrink-0" />
            <span className="truncate">{t('openSidePanel')}</span>
          </Button>
          {locale !== 'zh-en' && <Kbd>Alt+Shift+S</Kbd>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <div data-testid="popup-lang-switch">
            <SegmentedControl
              value={locale}
              onChange={(nextLocale) => void onUpdateSettings({ locale: nextLocale })}
              options={[
                { value: 'zh-CN', label: '中' },
                { value: 'en', label: 'EN' },
                { value: 'zh-en', label: '双' },
              ]}
            />
          </div>
          <Button
            variant="ghost"
            size="icon"
            data-testid="popup-docs-btn"
            onClick={() => openDocsGuide(locale)}
            title={t('userGuide')}
            aria-label={t('userGuide')}
          >
            <BookOpen size={15} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSettingsOpen(true)}
            title={t('settings')}
            aria-label={t('settings')}
          >
            <SettingsIcon size={15} />
          </Button>
        </div>
      </footer>

      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onUpdate={onUpdateSettings}
      />

      <Toaster position="bottom-center" theme={resolvedTheme} />
    </div>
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
        <PopupInner settings={settings} onUpdateSettings={handleUpdateSettings} />
      </I18nProvider>
    </ThemeProvider>
  );
}
