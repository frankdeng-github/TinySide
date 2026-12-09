import { ClipboardPaste, CornerDownLeft, Search, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useT, type DictKey } from '../i18n';
import { CATEGORIES } from '../plugin/catalog';
import { rankDetections } from '../plugin/detect';
import { getCatalog } from '../plugin/registry';
import type { ToolId } from '../plugin/types';
import type { Settings } from '../storage/settings';
import { cn } from './cn';
import { Badge, Button } from './primitives';
import { ToolIcon } from './ToolIcon';

export interface ToolMenuProps {
  activeToolId: ToolId;
  settings: Settings;
  onSelectTool: (toolId: ToolId, initialInput?: string) => void;
}

export function ToolMenu({ activeToolId, settings, onSelectTool }: ToolMenuProps) {
  const { t, locale, pair } = useT();
  const [query, setQuery] = useState('');
  const [pastedPayload, setPastedPayload] = useState<string | null>(null);

  const catalog = useMemo(() => {
    const disabledSet = new Set(settings.disabledTools);
    return getCatalog().filter((c) => c.id === 'tool-manager' || !disabledSet.has(c.id));
  }, [settings.disabledTools]);

  const readyTools = useMemo(() => catalog.filter((c) => c.status === 'ready'), [catalog]);

  const favoriteTools = useMemo(
    () => readyTools.filter((item) => settings.favorites.includes(item.id)),
    [readyTools, settings.favorites],
  );

  const detections = useMemo(() => {
    const source = pastedPayload ?? query;
    if (!source.trim()) return [];
    return rankDetections(source, readyTools);
  }, [pastedPayload, query, readyTools]);

  const trimmedQuery = query.trim().toLowerCase();

  const groupedTools = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const catPair = pair(`cat.${cat.id}` as DictKey);
      const items = catalog.filter((item) => {
        if (item.category !== cat.id) return false;
        if (!trimmedQuery) return true;
        const namePair = pair(`tool.${item.id}.name` as DictKey);
        const descPair = pair(`tool.${item.id}.desc` as DictKey);
        const haystack = [
          item.id,
          namePair.zh,
          namePair.en,
          descPair.zh,
          descPair.en,
          catPair.zh,
          catPair.en,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(trimmedQuery);
      });
      return { category: cat, items };
    }).filter((group) => group.items.length > 0);
  }, [catalog, pair, trimmedQuery]);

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

  const clearQuery = () => {
    setQuery('');
    setPastedPayload(null);
  };

  const hasResults = groupedTools.length > 0 || detections.length > 0;

  return (
    <div
      data-testid="sidepanel-tool-menu"
      className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden"
    >
      <div className="flex h-9 shrink-0 items-center gap-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5">
        <Search size={14} className="shrink-0 text-[var(--text-tertiary)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            if (!v) setPastedPayload(null);
          }}
          onPaste={handlePaste}
          placeholder={t('searchToolsPlaceholder')}
          aria-label={t('searchChip')}
          data-testid="menu-search-input"
          className="h-full min-w-0 flex-1 bg-transparent text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
        />
        {(query || pastedPayload) && (
          <Button
            variant="ghost"
            size="xs"
            onClick={clearQuery}
            title={t('json.action.clear')}
            aria-label={t('json.action.clear')}
            className="h-6 w-6 shrink-0 p-0"
          >
            <X size={12} />
          </Button>
        )}
        <Button
          variant="ghost"
          size="xs"
          onClick={handleReadClipboard}
          title={t('readClipboard')}
          aria-label={t('readClipboard')}
          className="h-6 w-6 shrink-0 p-0"
        >
          <ClipboardPaste size={13} />
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5">
        {detections.length > 0 && (
          <section className="space-y-1">
            <div className="px-1 text-[11px] font-medium text-[var(--text-tertiary)]">
              {t('detected')}
            </div>
            <div className="overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
              {detections.map((d, idx) => {
                const item = readyTools.find((c) => c.id === d.toolId);
                if (!item) return null;
                const payload = pastedPayload ?? query;
                return (
                  <button
                    key={`menu-det-${d.toolId}`}
                    type="button"
                    onClick={() => onSelectTool(d.toolId, payload)}
                    className={cn(
                      'ts-hover-row flex h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] px-2 text-left text-[12.5px] text-[var(--text-primary)]',
                      idx === 0 && 'bg-[var(--accent-soft)] text-[var(--accent)]',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ToolIcon name={item.icon} className="shrink-0 text-[var(--accent)]" />
                      <span className="truncate font-medium">
                        {t(`tool.${item.id}.name` as DictKey)}
                      </span>
                      {d.preview && (
                        <span className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                          {d.preview}
                        </span>
                      )}
                    </span>
                    <CornerDownLeft size={13} className="shrink-0 text-[var(--accent)]" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {!trimmedQuery && !pastedPayload && favoriteTools.length > 0 && (
          <section className="space-y-1.5">
            <div className="px-1 text-[11px] font-medium text-[var(--text-tertiary)]">
              {t('favorites')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {favoriteTools.map((item) => {
                const active = item.id === activeToolId;
                const nameKey = `tool.${item.id}.name` as DictKey;
                const { zh, en } = pair(nameKey);
                return (
                  <button
                    key={`fav-${item.id}`}
                    type="button"
                    onClick={() => onSelectTool(item.id)}
                    className={cn(
                      'ts-pressable flex min-h-[48px] min-w-0 cursor-pointer items-center gap-2 rounded-[8px] border px-2.5 py-2 text-left',
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]',
                    )}
                  >
                    <ToolIcon
                      name={item.icon}
                      className="shrink-0 text-[var(--accent)]"
                    />
                    {locale === 'zh-en' ? (
                      <span className="flex min-w-0 flex-col leading-tight">
                        <span className="truncate text-[12px] font-medium">{en}</span>
                        <span className="truncate text-[10px] text-[var(--text-tertiary)]">
                          {zh}
                        </span>
                      </span>
                    ) : (
                      <span className="truncate text-[12px] font-medium">{t(nameKey)}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {!hasResults ? (
          <div className="py-8 text-center text-[12px] text-[var(--text-tertiary)]">
            {t('noToolsFound')}
          </div>
        ) : (
          <nav aria-label={t('allTools')} className="space-y-3 pb-1">
            {groupedTools.map(({ category, items }) => (
              <section key={category.id} className="space-y-1">
                <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-[var(--text-tertiary)]">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: category.dotColor }}
                  />
                  <span>{t(`cat.${category.id}` as DictKey)}</span>
                </div>
                <div className="overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
                  {items.map((item) => {
                    const active = item.id === activeToolId;
                    const disabled = item.status === 'soon';
                    const nameKey = `tool.${item.id}.name` as DictKey;
                    const descKey = `tool.${item.id}.desc` as DictKey;
                    const namePair = pair(nameKey);
                    const descPair = pair(descKey);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`menu-tool-${item.id}`}
                        aria-current={active ? 'page' : undefined}
                        aria-disabled={disabled}
                        disabled={disabled}
                        onClick={() => !disabled && onSelectTool(item.id)}
                        className={cn(
                          'ts-hover-row relative flex w-full min-w-0 items-center justify-between gap-2 rounded-[6px] px-2 py-1.5 text-left',
                          disabled
                            ? 'cursor-not-allowed text-[var(--text-tertiary)] opacity-60'
                            : 'cursor-pointer text-[var(--text-primary)]',
                          active && 'bg-[var(--accent-soft)] text-[var(--accent)]',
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
                          <span className="flex min-w-0 flex-col leading-tight">
                            {locale === 'zh-en' ? (
                              <>
                                <span className="truncate text-[12px] font-medium">
                                  {namePair.en}
                                  <span className="ml-1 text-[10.5px] font-normal text-[var(--text-tertiary)]">
                                    {namePair.zh}
                                  </span>
                                </span>
                                <span className="truncate text-[10.5px] font-normal text-[var(--text-tertiary)]">
                                  {descPair.en}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="truncate text-[12.5px] font-medium">
                                  {t(nameKey)}
                                </span>
                                <span className="truncate text-[11px] font-normal text-[var(--text-tertiary)]">
                                  {t(descKey)}
                                </span>
                              </>
                            )}
                          </span>
                        </span>
                        {disabled && <Badge>{t('soon')}</Badge>}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
