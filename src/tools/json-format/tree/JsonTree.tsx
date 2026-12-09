import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { parse as losslessParse } from 'lossless-json';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { cn } from '@/src/core/ui/cn';
import { Badge, Button } from '@/src/core/ui/primitives';
import { collectAllExpandablePaths, flattenJsonTree, type FlatTreeNode } from './flatten';

export function JsonTree({ jsonText }: { jsonText: string }) {
  const { t } = useT();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => new Set(['$']));

  const parsed = useMemo(() => {
    try {
      return { ok: true as const, value: losslessParse(jsonText) };
    } catch {
      return { ok: false as const };
    }
  }, [jsonText]);

  const rows = useMemo(() => {
    if (!parsed.ok) return [];
    return flattenJsonTree(parsed.value, expandedPaths);
  }, [parsed, expandedPaths]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 26,
    overscan: 16,
  });

  const togglePath = (path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const expandAll = () => {
    if (!parsed.ok) return;
    setExpandedPaths(collectAllExpandablePaths(parsed.value));
  };

  const collapseAll = () => {
    setExpandedPaths(new Set(['$']));
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const valueColorClass = (node: FlatTreeNode) => {
    switch (node.valueType) {
      case 'string':
        return 'text-[#2F7D32] dark:text-[#4ADE80]';
      case 'number':
        return 'text-[#2563EB] dark:text-[#60A5FA]';
      case 'boolean':
        return 'text-[#7A5C8E] dark:text-[#C084FC]';
      case 'null':
        return 'text-[var(--text-tertiary)] italic';
      default:
        return 'text-[var(--text-tertiary)]';
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="flex h-7 shrink-0 items-center justify-end gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2">
        <Button variant="ghost" size="xs" onClick={expandAll}>
          {t('json.action.expandAll')}
        </Button>
        <Button variant="ghost" size="xs" onClick={collapseAll}>
          {t('json.action.collapseAll')}
        </Button>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto font-mono text-[12px]">
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualizer.getVirtualItems().map((vItem) => {
            const row = rows[vItem.index];
            if (!row) return null;
            return (
              <div
                key={row.path}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${vItem.size}px`,
                  transform: `translateY(${vItem.start}px)`,
                  paddingLeft: `${8 + row.depth * 14}px`,
                }}
                className="group ts-hover-row flex items-center justify-between gap-2 pr-2"
              >
                <div className="flex min-w-0 items-center gap-1">
                  {row.expandable ? (
                    <button
                      type="button"
                      onClick={() => togglePath(row.path)}
                      className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                      aria-label={row.expanded ? t('common.collapse') : t('common.expand')}
                    >
                      {row.expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>
                  ) : (
                    <span className="inline-block w-4 shrink-0" />
                  )}

                  {row.key !== null && (
                    <span className="shrink-0 text-[var(--text-primary)]">
                      {JSON.stringify(row.key)}
                      <span className="text-[var(--text-tertiary)]">: </span>
                    </span>
                  )}

                  <span className={cn('truncate', valueColorClass(row))}>{row.displayValue}</span>

                  {row.isBigInt && <Badge variant="accent">BigInt</Badge>}
                </div>

                <div className="hidden shrink-0 items-center gap-1 group-hover:flex">
                  <button
                    type="button"
                    onClick={() => void copyText(row.path)}
                    title={t('json.copyPath')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <span>{row.path}</span>
                    <Copy size={10} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
