import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Moon,
  PanelRight,
  Search,
  Settings as SettingsIcon,
  Sun,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { Toaster } from 'sonner';
import { cycleLocale, useT } from '../i18n';
import { CATEGORIES, CATEGORY_DOT_MAP } from '../plugin/catalog';
import { getCatalog } from '../plugin/registry';
import type { ToolId, ToolMode, ToolStatus } from '../plugin/types';
import type { Settings } from '../storage/settings';
import { cn } from './cn';
import { CommandPalette } from './CommandPalette';
import { openDocsGuide } from './docsLink';
import { Badge, Button, Kbd, SegmentedControl } from './primitives';
import { SettingsSheet } from './SettingsSheet';
import { resolveTheme } from './ThemeProvider';
import { ToolIcon } from './ToolIcon';

export interface ToolShellProps {
  mode: ToolMode;
  activeToolId: ToolId;
  status: ToolStatus;
  settings: Settings;
  onUpdateSettings: (patch: Partial<Settings>) => Promise<void>;
  onSelectTool: (toolId: ToolId, initialInput?: string) => void;
  onSwitchMode: () => void;
  isMenuOpen?: boolean;
  onBackToMenu?: () => void;
  children: React.ReactNode;
}

export function ToolShell({
  mode,
  activeToolId,
  status,
  settings,
  onUpdateSettings,
  onSelectTool,
  onSwitchMode,
  isMenuOpen = false,
  onBackToMenu,
  children,
}: ToolShellProps) {
  const { t, locale, pair } = useT();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const langBadgeLabel = locale === 'zh-CN' ? '中' : locale === 'en' ? 'EN' : 'EN/中';

  const catalog = useMemo(() => {
    const disabledSet = new Set(settings.disabledTools);
    return getCatalog().filter((c) => c.id === 'tool-manager' || !disabledSet.has(c.id));
  }, [settings.disabledTools]);
  const activeItem = catalog.find((c) => c.id === activeToolId);
  const resolvedTheme = resolveTheme(settings.theme);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    void onUpdateSettings({ theme: next });
  };

  const statusBar = (
    <footer className="flex h-6 shrink-0 items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-[11px] text-[var(--text-secondary)] tabular-nums">
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={cn(
            'h-1.5 w-1.5 shrink-0 rounded-full',
            status.kind === 'valid' && 'bg-[var(--success)]',
            status.kind === 'error' && 'bg-[var(--danger)]',
            (status.kind === 'idle' || status.kind === 'info') && 'bg-[var(--text-tertiary)]',
          )}
        />
        <span className="truncate font-medium text-[var(--text-primary)]">{status.label}</span>
        {status.meta?.map((m, idx) => (
          <React.Fragment key={idx}>
            <span className="text-[var(--text-tertiary)]">·</span>
            <span className="truncate font-mono-tabular">{m}</span>
          </React.Fragment>
        ))}
      </div>
      {status.badge && (
        <span className="shrink-0 font-mono text-[10px] text-[var(--text-tertiary)]">
          {status.badge}
        </span>
      )}
    </footer>
  );

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {mode === 'workspace' && (
        <aside
          className={cn(
            'hidden shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:flex',
            locale === 'zh-en' ? 'w-[256px]' : 'w-[220px]',
          )}
        >
          <div className="flex h-11 items-center gap-2 border-b border-[var(--border-subtle)] px-3">
            <img src="/icon/32.png" alt="" className="h-5 w-5 rounded-[4px]" />
            <span className="text-[13px] font-semibold tracking-[-0.01em]">
              {t('appNameFull')}
            </span>
          </div>

          <div className="p-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex h-8 w-full cursor-pointer items-center justify-between rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-tertiary)] hover:bg-[var(--bg-muted)]"
            >
              <span className="flex items-center gap-1.5">
                <Search size={13} />
                {t('searchChip')}
              </span>
              <Kbd>⌘K</Kbd>
            </button>
          </div>

          <nav className="flex-1 space-y-3 overflow-y-auto px-2 pb-2">
            {CATEGORIES.map((cat) => {
              const items = catalog.filter((item) => item.category === cat.id);
              if (items.length === 0) return null;
              return (
                <div key={cat.id} className="space-y-0.5">
                  <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-[var(--text-tertiary)]">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: cat.dotColor }}
                    />
                    {t(`cat.${cat.id}` as Parameters<typeof t>[0])}
                  </div>
                  {items.map((item) => {
                    const active = item.id === activeToolId;
                    const disabled = item.status === 'soon';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-disabled={disabled}
                        disabled={disabled}
                        onClick={() => !disabled && onSelectTool(item.id)}
                        className={cn(
                          'ts-hover-row relative flex w-full items-center justify-between rounded-[6px] px-2 text-[12px]',
                          locale === 'zh-en' ? 'min-h-8 py-1.5' : 'h-8',
                          disabled
                            ? 'cursor-not-allowed text-[var(--text-tertiary)] opacity-60'
                            : 'cursor-pointer text-[var(--text-primary)]',
                          active && 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]',
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full bg-[var(--accent)]" />
                        )}
                        <span className="flex min-w-0 items-center gap-2">
                          <ToolIcon
                            name={item.icon}
                            className={cn(
                              'shrink-0',
                              active ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]',
                            )}
                          />
                          {locale === 'zh-en' ? (
                            <span className="flex min-w-0 flex-col text-left leading-tight">
                              <span className="truncate text-[12px]">
                                {pair(`tool.${item.id}.name` as Parameters<typeof t>[0]).en}
                              </span>
                              <span className="truncate text-[10px] font-normal text-[var(--text-tertiary)]">
                                {pair(`tool.${item.id}.name` as Parameters<typeof t>[0]).zh}
                              </span>
                            </span>
                          ) : (
                            <span className="truncate">
                              {t(`tool.${item.id}.name` as Parameters<typeof t>[0])}
                            </span>
                          )}
                        </span>
                        {disabled && <Badge>{t('soon')}</Badge>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          <div className="flex h-10 shrink-0 items-center justify-between gap-1 border-t border-[var(--border-subtle)] px-2">
            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSettingsOpen(true)}
                title={t('settings')}
                aria-label={t('settings')}
              >
                <SettingsIcon size={15} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                title={t('themeToggle')}
                aria-label={t('themeToggle')}
              >
                {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                data-testid="open-docs-btn"
                onClick={() => openDocsGuide(locale)}
                title={t('userGuide')}
                aria-label={t('userGuide')}
              >
                <BookOpen size={15} />
              </Button>
            </div>
            <div data-testid="sidebar-lang-switch">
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
          </div>
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {mode === 'sidepanel' && isMenuOpen ? (
              <>
                <img src="/icon/32.png" alt="" className="h-5 w-5 shrink-0 rounded-[4px]" />
                <h1 className="truncate text-[14px] font-semibold tracking-[-0.01em]">
                  {t('toolMenu')}
                </h1>
              </>
            ) : (
              <>
                {mode === 'sidepanel' && onBackToMenu ? (
                  <>
                    <Button
                      variant="ghost"
                      size={locale === 'zh-en' ? 'icon' : 'xs'}
                      data-testid="back-to-menu-btn"
                      onClick={onBackToMenu}
                      title={t('backToMenu')}
                      aria-label={t('backToMenu')}
                      className={cn(
                        'shrink-0',
                        locale !== 'zh-en' && 'h-7 gap-1 px-1.5 text-[12px]',
                      )}
                    >
                      <ArrowLeft size={14} className="shrink-0" />
                      {locale !== 'zh-en' && <span>{t('menuLabel')}</span>}
                    </Button>
                    <span
                      className="h-3.5 w-px shrink-0 bg-[var(--border-subtle)]"
                      aria-hidden="true"
                    />
                  </>
                ) : (
                  mode === 'sidepanel' && (
                    <img src="/icon/32.png" alt="" className="h-5 w-5 shrink-0 rounded-[4px]" />
                  )
                )}
                {activeItem && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: CATEGORY_DOT_MAP[activeItem.category] }}
                  />
                )}
                <h1 className="truncate text-[14px] font-semibold tracking-[-0.01em]">
                  {t(`tool.${activeToolId}.name` as Parameters<typeof t>[0])}
                </h1>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {mode === 'sidepanel' && (
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                title={t('searchChip')}
                aria-label={t('searchChip')}
                className="flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-2 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Search size={12} />
                {locale !== 'zh-en' && <span>{t('searchChip')}</span>}
                <Kbd>⌘K</Kbd>
              </button>
            )}

            {mode === 'sidepanel' && (
              <Button
                variant="ghost"
                size="xs"
                data-testid="lang-cycle-btn"
                onClick={() => void onUpdateSettings({ locale: cycleLocale(locale) })}
                title={t('settings.languageSwitch')}
                aria-label={t('settings.languageSwitch')}
                className="px-1.5 font-mono text-[11px]"
              >
                {langBadgeLabel}
              </Button>
            )}

            <Button
              variant="ghost"
              size={mode === 'workspace' ? 'sm' : 'icon'}
              onClick={onSwitchMode}
              title={mode === 'sidepanel' ? t('openInWorkspace') : t('backToSidePanel')}
              aria-label={mode === 'sidepanel' ? t('openInWorkspace') : t('backToSidePanel')}
            >
              {mode === 'sidepanel' ? (
                <ExternalLink size={14} />
              ) : (
                <>
                  <PanelRight size={14} />
                  <span>{t('backToSidePanel')}</span>
                </>
              )}
            </Button>

            {mode === 'sidepanel' && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  data-testid="open-docs-btn"
                  onClick={() => openDocsGuide(locale)}
                  title={t('userGuide')}
                  aria-label={t('userGuide')}
                >
                  <BookOpen size={14} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSettingsOpen(true)}
                  title={t('settings')}
                  aria-label={t('settings')}
                >
                  <SettingsIcon size={14} />
                </Button>
              </>
            )}
          </div>
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden p-2">{children}</main>

        {statusBar}
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onSelectTool={onSelectTool}
      />

      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        onUpdate={onUpdateSettings}
      />

      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        toastOptions={{
          duration: 1800,
          style: {
            fontSize: '12px',
            padding: '8px 12px',
          },
        }}
      />
    </div>
  );
}
