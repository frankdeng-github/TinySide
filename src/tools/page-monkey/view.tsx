import { Download, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { sendMessage } from '@/src/core/messaging/protocol';
import type { ToolViewProps } from '@/src/core/plugin/types';
import {
  deleteUserscript,
  listUserscripts,
  saveUserscript,
  type UserscriptRecord,
} from '@/src/core/storage/db';
import { CodeEditor } from '@/src/core/ui/CodeEditor';
import { cn } from '@/src/core/ui/cn';
import { Button, Switch } from '@/src/core/ui/primitives';
import { exportUserscriptFile, parseUserscriptMetadata } from './core';

const DEFAULT_SCRIPT: UserscriptRecord = {
  id: 'sample-banner',
  name: 'TinySide Sample',
  matches: ['https://example.com/*'],
  enabled: false,
  runAt: 'document_idle',
  code: `console.log('[TinySide] Userscript active on', location.href);`,
  updatedAt: Date.now(),
};

export default function PageMonkeyView({ onStatus }: ToolViewProps) {
  const { t } = useT();
  const [scripts, setScripts] = useState<UserscriptRecord[]>([]);
  const [activeId, setActiveId] = useState<string>('sample-banner');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void listUserscripts().then((list) => {
      if (list.length === 0) {
        void saveUserscript(DEFAULT_SCRIPT).then(() => setScripts([DEFAULT_SCRIPT]));
      } else {
        setScripts(list);
        setActiveId(list[0]!.id);
      }
    });
  }, []);

  const active = scripts.find((s) => s.id === activeId) ?? scripts[0] ?? null;

  useEffect(() => {
    const enabledCount = scripts.filter((s) => s.enabled).length;
    onStatus({
      kind: 'idle',
      label: `${scripts.length} ${t('monkey.scriptsCount')}`,
      meta: [`${enabledCount} ${t('monkey.enabledCount')}`],
    });
  }, [scripts, onStatus, t]);

  const updateActive = (patch: Partial<UserscriptRecord>) => {
    if (!active) return;
    const next = { ...active, ...patch, updatedAt: Date.now() };
    setScripts((prev) => prev.map((s) => (s.id === active.id ? next : s)));
    void saveUserscript(next);
  };

  const createNew = () => {
    const id = `script-${Date.now()}`;
    const item: UserscriptRecord = {
      id,
      name: 'New Script',
      matches: ['https://example.com/*'],
      enabled: false,
      runAt: 'document_idle',
      code: `console.log('Hello from TinySide');`,
      updatedAt: Date.now(),
    };
    setScripts((prev) => [item, ...prev]);
    setActiveId(id);
    void saveUserscript(item);
  };

  const removeActive = () => {
    if (!active) return;
    void deleteUserscript(active.id);
    const rest = scripts.filter((s) => s.id !== active.id);
    setScripts(rest);
    if (rest[0]) setActiveId(rest[0].id);
  };

  const handleImport = async (file: File) => {
    const text = await file.text();
    const meta = parseUserscriptMetadata(text);
    const id = `import-${Date.now()}`;
    const item: UserscriptRecord = {
      id,
      name: meta.name,
      matches: meta.matches,
      enabled: false,
      runAt: meta.runAt,
      code: text,
      updatedAt: Date.now(),
    };
    setScripts((prev) => [item, ...prev]);
    setActiveId(id);
    void saveUserscript(item);
  };

  const handleExport = () => {
    if (!active) return;
    const content = exportUserscriptFile(active);
    const blob = new Blob([content], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.name.toLowerCase().replace(/\s+/g, '-')}.user.js`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSync = async () => {
    try {
      const origins = Array.from(
        new Set(scripts.filter((s) => s.enabled).flatMap((s) => s.matches)),
      );
      await chrome.permissions.request({
        permissions: ['userScripts'],
        origins: origins.length > 0 ? origins : undefined,
      });
    } catch {
      // Proceed to check chrome.userScripts availability in background
    }

    const res = await sendMessage('syncUserscripts', {
      scripts: scripts.map((s) => ({
        id: s.id,
        matches: s.matches,
        enabled: s.enabled,
        code: s.code,
        runAt: s.runAt,
      })),
    });
    if (res.ok) {
      toast.success(`${t('monkey.synced')} ${res.registered}`);
    } else {
      toast.error(res.error ?? t('monkey.syncFailed'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="primary" size="xs" onClick={createNew}>
            <Plus size={12} />
            {t('monkey.new')}
          </Button>
          <Button variant="secondary" size="xs" onClick={() => fileRef.current?.click()}>
            <Upload size={12} />
            {t('monkey.import')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".js,.user.js"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
            }}
          />
          <Button variant="ghost" size="xs" disabled={!active} onClick={handleExport}>
            <Download size={12} />
            {t('monkey.export')}
          </Button>
        </div>

        <Button variant="primary" size="xs" onClick={() => void handleSync()}>
          <ShieldCheck size={12} />
          {t('monkey.sync')}
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 gap-2">
        <div className="w-[180px] shrink-0 space-y-1 overflow-y-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5">
          {scripts.map((s) => (
            <div
              key={s.id}
              onClick={() => setActiveId(s.id)}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-1 rounded-[6px] px-2 py-1.5 text-[12px]',
                s.id === active?.id ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-[var(--bg-muted)]',
              )}
            >
              <span className="truncate font-medium">{s.name}</span>
              <Switch
                checked={s.enabled}
                onCheckedChange={(enabled) => {
                  const next = { ...s, enabled, updatedAt: Date.now() };
                  setScripts((prev) => prev.map((x) => (x.id === s.id ? next : x)));
                  void saveUserscript(next);
                }}
                aria-label={s.name}
              />
            </div>
          ))}
        </div>

        {active && (
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={active.name}
                onChange={(e) => updateActive({ name: e.target.value })}
                className="h-7 w-40 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] font-medium"
              />
              <input
                type="text"
                value={active.matches.join(', ')}
                onChange={(e) =>
                  updateActive({
                    matches: e.target.value
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  })
                }
                placeholder={t('monkey.matches')}
                className="h-7 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono text-[11px]"
              />
              <Button variant="ghost" size="xs" onClick={removeActive} title={t('common.delete')}>
                <Trash2 size={12} />
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <CodeEditor
                value={active.code}
                onChange={(code) => updateActive({ code })}
                language="plain"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
