import { Download, Star, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { TOOL_CATALOG_BASE } from '@/src/core/plugin/catalog';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { DEFAULT_SETTINGS, settingsStorage, type Settings } from '@/src/core/storage/settings';
import { cn } from '@/src/core/ui/cn';
import { Button, Switch } from '@/src/core/ui/primitives';
import { ToolIcon } from '@/src/core/ui/ToolIcon';
import { exportSettingsJson, importSettingsJson } from './core';

export default function ToolManagerView({ onStatus }: ToolViewProps) {
  const { t } = useT();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [grantedOrigins, setGrantedOrigins] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void settingsStorage.getValue().then(setSettings);
    chrome.permissions?.getAll?.().then((p) => {
      setGrantedOrigins(p.origins ?? []);
    });
  }, []);

  const enabledCount = useMemo(
    () =>
      TOOL_CATALOG_BASE.filter(
        (item) => item.id === 'tool-manager' || !settings.disabledTools.includes(item.id),
      ).length,
    [settings.disabledTools],
  );

  useEffect(() => {
    onStatus({
      kind: 'valid',
      label: `${enabledCount}/${TOOL_CATALOG_BASE.length} ${t('mgr.enabled')}`,
      meta: [`${settings.favorites.length} ${t('favorites')}`],
    });
  }, [enabledCount, settings.favorites.length, onStatus, t]);

  const updateSettings = async (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    await settingsStorage.setValue(next);
  };

  const toggleFavorite = (id: string) => {
    const exists = settings.favorites.includes(id);
    const favorites = exists
      ? settings.favorites.filter((x) => x !== id)
      : [...settings.favorites, id];
    void updateSettings({ favorites });
  };

  const toggleEnabled = (id: string, enabled: boolean) => {
    if (id === 'tool-manager') return;
    const disabledTools = enabled
      ? settings.disabledTools.filter((x) => x !== id)
      : Array.from(new Set([...settings.disabledTools, id]));
    void updateSettings({ disabledTools });
  };

  const handleExport = () => {
    const blob = new Blob([exportSettingsJson(settings)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tinyside-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (file: File) => {
    const res = importSettingsJson(await file.text());
    if (res.ok) {
      setSettings(res.settings);
      await settingsStorage.setValue(res.settings);
      toast.success(t('mgr.imported'));
    } else {
      toast.error(res.error);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1.5">
        <span className="px-1 text-[12px] font-medium">{t('mgr.tools')}</span>
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="xs" onClick={handleExport}>
            <Download size={12} />
            {t('mgr.export')}
          </Button>
          <Button variant="secondary" size="xs" onClick={() => fileRef.current?.click()}>
            <Upload size={12} />
            {t('mgr.import')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
            }}
          />
        </div>
      </div>

      <div className="divide-y divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        {TOOL_CATALOG_BASE.map((item) => {
          const isFav = settings.favorites.includes(item.id);
          const isEnabled =
            item.id === 'tool-manager' || !settings.disabledTools.includes(item.id);
          return (
            <div key={item.id} className="flex h-9 items-center justify-between gap-2 px-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <ToolIcon name={item.icon} className="shrink-0 text-[var(--text-secondary)]" />
                <span className="truncate text-[12px] font-medium">
                  {t(`tool.${item.id}.name` as Parameters<typeof t>[0])}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleFavorite(item.id)}
                  aria-label={`${t('favorites')} ${t(`tool.${item.id}.name` as Parameters<typeof t>[0])}`}
                  className={cn(
                    'cursor-pointer p-1',
                    isFav ? 'text-[var(--accent)]' : 'text-[var(--text-tertiary)]',
                  )}
                >
                  <Star size={13} fill={isFav ? 'currentColor' : 'none'} />
                </button>
                <Switch
                  checked={isEnabled}
                  onCheckedChange={(v) => toggleEnabled(item.id, v)}
                  aria-label={`${t('mgr.enabled')} ${t(`tool.${item.id}.name` as Parameters<typeof t>[0])}`}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[11px]">
        <div className="font-medium text-[var(--text-secondary)]">{t('mgr.permissions')}</div>
        <div className="font-mono text-[var(--text-tertiary)]">
          {grantedOrigins.length > 0 ? grantedOrigins.join(', ') : t('settings.noAuthorizedOrigins')}
        </div>
        <div className="text-[var(--text-tertiary)]">{t('mgr.shortcuts')}</div>
      </div>
    </div>
  );
}
