import { Command } from 'cmdk';
import { ClipboardPaste, CornerDownLeft, Search } from 'lucide-react';
import { Dialog } from 'radix-ui';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '../i18n';
import { CATEGORY_DOT_MAP } from '../plugin/catalog';
import { rankDetections } from '../plugin/detect';
import { getCatalog } from '../plugin/registry';
import type { ToolId } from '../plugin/types';
import { cn } from './cn';
import { Badge, Button, Kbd } from './primitives';
import { ToolIcon } from './ToolIcon';

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectTool: (toolId: ToolId, initialInput?: string) => void;
}

export function CommandPalette({ open, onOpenChange, onSelectTool }: CommandPaletteProps) {
  const { t, locale, pair } = useT();
  const [query, setQuery] = useState('');
  const [pastedPayload, setPastedPayload] = useState<string | null>(null);

  const catalog = useMemo(() => getCatalog(), []);
  const readyTools = useMemo(() => catalog.filter((c) => c.status === 'ready'), [catalog]);
  const soonTools = useMemo(() => catalog.filter((c) => c.status === 'soon'), [catalog]);

  const detections = useMemo(() => {
    const source = pastedPayload ?? query;
    if (!source.trim()) return [];
    return rankDetections(source, readyTools);
  }, [pastedPayload, query, readyTools]);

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
      setQuery(text.slice(0, 80));
    } catch {
      toast.error(t('clipboardDenied'));
    }
  };

  const pickTool = (toolId: ToolId, initialInput?: string) => {
    onSelectTool(toolId, initialInput);
    onOpenChange(false);
    setQuery('');
    setPastedPayload(null);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setQuery('');
          setPastedPayload(null);
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-label={t('searchChip')}
          className="fixed left-1/2 top-[12%] z-50 w-[min(560px,calc(100vw-16px))] -translate-x-1/2 overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[0_8px_24px_rgba(0,0,0,0.12)] focus:outline-none"
        >
          <Command shouldFilter={!pastedPayload && detections.length === 0} className="flex flex-col">
            <div className="flex h-10 items-center gap-2 border-b border-[var(--border-subtle)] px-3">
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
                className="shrink-0"
              >
                <ClipboardPaste size={13} />
              </Button>
              <Kbd>Esc</Kbd>
            </div>

            <Command.List className="max-h-[340px] overflow-y-auto p-1.5">
              <Command.Empty className="py-6 text-center text-[12px] text-[var(--text-tertiary)]">
                {t('noToolsFound')}
              </Command.Empty>

              {detections.length > 0 && (
                <Command.Group
                  heading={t('detected')}
                  className="mb-1 text-[11px] font-medium text-[var(--text-tertiary)] [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1"
                >
                  {detections.map((d, idx) => {
                    const item = readyTools.find((c) => c.id === d.toolId);
                    if (!item) return null;
                    const payload = pastedPayload ?? query;
                    return (
                      <Command.Item
                        key={`det-${d.toolId}`}
                        value={`det-${d.toolId}`}
                        onSelect={() => pickTool(d.toolId, payload)}
                        className={cn(
                          'flex h-8 cursor-pointer items-center justify-between rounded-[6px] px-2 text-[13px] text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent)]',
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
                </Command.Group>
              )}

              <Command.Group
                heading={t('allTools')}
                className="text-[11px] font-medium text-[var(--text-tertiary)] [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1"
              >
              {readyTools.map((item) => {
                const nameKey = `tool.${item.id}.name` as Parameters<typeof t>[0];
                const { zh, en } = pair(nameKey);
                return (
                  <Command.Item
                    key={item.id}
                    value={`${item.id} ${zh} ${en}`}
                    onSelect={() => pickTool(item.id)}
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
                    className="flex h-8 cursor-not-allowed items-center justify-between rounded-[6px] px-2 text-[13px] text-[var(--text-tertiary)] opacity-65"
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
                    <Badge>{t('soon')}</Badge>
                  </div>
                ))}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
