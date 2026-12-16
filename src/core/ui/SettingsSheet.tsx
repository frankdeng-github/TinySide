import { BookOpen, ExternalLink, Trash2, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { toast } from 'sonner';
import { useT } from '../i18n';
import { sendMessage } from '../messaging/protocol';
import { clearAllDrafts } from '../storage/db';
import type { Settings } from '../storage/settings';
import { openDocsGuide } from './docsLink';
import { Button, SegmentedControl, Switch } from './primitives';

export interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: Settings;
  onUpdate: (patch: Partial<Settings>) => Promise<void>;
}

export function SettingsSheet({ open, onOpenChange, settings, onUpdate }: SettingsSheetProps) {
  const { t, locale } = useT();

  const handleIconActionChange = async (iconAction: 'popup' | 'sidepanel') => {
    await onUpdate({ iconAction });
    try {
      await sendMessage('syncIconAction', { iconAction });
    } catch {
      // Background may not be reachable in unit tests
    }
  };

  const syncJsonAutoView = async (enabled: boolean, origins: string[]) => {
    await onUpdate({ jsonAutoView: { enabled, origins } });
    try {
      await sendMessage('syncJsonAutoView', { enabled, origins });
    } catch {
      // Ignore in test environments
    }
  };

  const requestOriginPermission = async (originPatterns: string[]) => {
    try {
      const granted = await chrome.permissions.request({ origins: originPatterns });
      if (!granted) {
        toast.error(t('settings.permissionDenied'));
        return;
      }
      const nextOrigins = Array.from(new Set([...settings.jsonAutoView.origins, ...originPatterns]));
      await syncJsonAutoView(true, nextOrigins);
      toast.success(t('settings.permissionGranted'));
    } catch {
      toast.error(t('settings.permissionDenied'));
    }
  };

  const handleAuthorizeCurrentSite = async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.url || !/^https?:\/\//.test(tab.url)) {
        toast.error(t('settings.permissionDenied'));
        return;
      }
      const url = new URL(tab.url);
      await requestOriginPermission([`${url.origin}/*`]);
    } catch {
      toast.error(t('settings.permissionDenied'));
    }
  };

  const handleRevokeOrigin = async (origin: string) => {
    try {
      await chrome.permissions.remove({ origins: [origin] });
    } catch {
      // Ignore if already removed
    }
    const nextOrigins = settings.jsonAutoView.origins.filter((o) => o !== origin);
    await syncJsonAutoView(nextOrigins.length > 0 ? settings.jsonAutoView.enabled : false, nextOrigins);
  };

  const handleClearDrafts = async () => {
    await clearAllDrafts();
    toast.success(t('settings.draftsCleared'));
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ts-overlay-animate fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-label={t('settings.title')}
          className="ts-overlay-animate fixed right-0 top-0 z-50 flex h-[100dvh] w-[min(400px,100vw)] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] focus:outline-none"
        >
          <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3">
            <Dialog.Title className="text-[14px] font-semibold tracking-[-0.01em]">
              {t('settings.title')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common.close')}>
                <X size={15} />
              </Button>
            </Dialog.Close>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-3 text-[13px]">
            {/* Appearance */}
            <section className="space-y-1.5">
              <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                {t('settings.theme')}
              </div>
              <SegmentedControl
                value={settings.theme}
                onChange={(theme) => onUpdate({ theme })}
                options={[
                  { value: 'system', label: t('settings.theme.system') },
                  { value: 'light', label: t('settings.theme.light') },
                  { value: 'dark', label: t('settings.theme.dark') },
                ]}
              />
            </section>

            {/* Language */}
            <section className="space-y-1.5">
              <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                {t('settings.language')}
              </div>
              <SegmentedControl
                value={locale}
                onChange={(nextLocale) => onUpdate({ locale: nextLocale })}
                options={[
                  { value: 'zh-CN', label: '中文' },
                  { value: 'en', label: 'English' },
                  { value: 'zh-en', label: 'English / 中文' },
                ]}
              />
            </section>

            {/* Toolbar Icon Click */}
            <section className="space-y-1.5">
              <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                {t('settings.iconAction')}
              </div>
              <SegmentedControl
                value={settings.iconAction}
                onChange={handleIconActionChange}
                options={[
                  { value: 'popup', label: t('settings.iconAction.popup') },
                  { value: 'sidepanel', label: t('settings.iconAction.sidepanel') },
                ]}
              />
            </section>

            {/* Web JSON Auto-Beautify */}
            <section className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[13px] font-medium text-[var(--text-primary)]">
                    {t('settings.jsonAutoView')}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {t('settings.jsonAutoViewDesc')}
                  </p>
                </div>
                <Switch
                  aria-label={t('settings.jsonAutoView')}
                  checked={settings.jsonAutoView.enabled}
                  onCheckedChange={(enabled) =>
                    syncJsonAutoView(enabled, settings.jsonAutoView.origins)
                  }
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Button variant="secondary" size="xs" onClick={handleAuthorizeCurrentSite}>
                  {t('settings.authorizeCurrentSite')}
                </Button>
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => requestOriginPermission(['https://*/*', 'http://*/*'])}
                >
                  {t('settings.authorizeAllSites')}
                </Button>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-medium text-[var(--text-tertiary)]">
                  {t('settings.authorizedOrigins')}
                </div>
                {settings.jsonAutoView.origins.length === 0 ? (
                  <div className="text-[11px] text-[var(--text-tertiary)]">
                    {t('settings.noAuthorizedOrigins')}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {settings.jsonAutoView.origins.map((origin) => (
                      <div
                        key={origin}
                        className="flex items-center justify-between rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px]"
                      >
                        <span className="truncate font-mono">{origin}</span>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleRevokeOrigin(origin)}
                        >
                          {t('settings.revoke')}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Help & Documentation */}
            <section className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
              <div>
                <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                  {t('settings.docs')}
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--text-tertiary)]">
                  {t('settings.docsDesc')}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                data-testid="settings-open-docs-btn"
                onClick={() => openDocsGuide(locale)}
              >
                <BookOpen size={13} />
                {t('settings.openDocs')}
                <ExternalLink size={11} className="opacity-70" />
              </Button>
            </section>

            {/* Local Drafts */}
            <section className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
              <div className="text-[12px] font-medium text-[var(--text-secondary)]">
                {t('settings.drafts')}
              </div>
              <Button variant="danger" size="sm" onClick={handleClearDrafts}>
                <Trash2 size={13} />
                {t('settings.clearDrafts')}
              </Button>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
