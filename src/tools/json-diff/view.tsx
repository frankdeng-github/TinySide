import { ArrowLeftRight, Copy, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { loadDraft, saveDraft } from '@/src/core/storage/db';
import { CodeEditor } from '@/src/core/ui/CodeEditor';
import { cn } from '@/src/core/ui/cn';
import { Badge, Button, SegmentedControl, Switch } from '@/src/core/ui/primitives';
import { createWorkerClient } from '@/src/core/workers/rpc';
import type { DiffKind, JsonDiffResult } from './core';
import type { JsonDiffWorkerApi } from './worker';

const SAMPLE_LEFT =
  '{"id":1786543219876543210,"name":"TinySide","version":"0.1.0","deprecated":true,"tags":["json","time"]}';
const SAMPLE_RIGHT =
  '{"id":1786543219876543211,"name":"TinySide","version":"0.2.0","tags":["json","time","diff"],"license":"MIT"}';

export default function JsonDiffView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [left, setLeft] = useState(initialInput ?? SAMPLE_LEFT);
  const [right, setRight] = useState(SAMPLE_RIGHT);
  const [sortKeys, setSortKeys] = useState(true);
  const [filter, setFilter] = useState<'all' | DiffKind>('all');
  const [outTab, setOutTab] = useState<'paths' | 'lines'>('paths');
  const [result, setResult] = useState<JsonDiffResult | null>(null);

  const workerClient = useMemo(
    () =>
      createWorkerClient<JsonDiffWorkerApi>(
        () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { timeoutMs: 10_000 },
      ),
    [],
  );

  useEffect(() => () => workerClient.dispose(), [workerClient]);

  useEffect(() => {
    if (initialInput !== undefined) return;
    void loadDraft('json-diff').then((draft) => {
      if (draft?.content) {
        setLeft(draft.content);
        if (typeof draft.meta?.right === 'string') {
          setRight(draft.meta.right);
        }
      }
    });
  }, [initialInput]);

  const runDiff = useCallback(
    async (l: string, r: string, sort: boolean) => {
      if (!l.trim() || !r.trim()) {
        setResult(null);
        onStatus({ kind: 'idle', label: t('json.status.idle') });
        return;
      }
      const res = await workerClient.call('diffJson', [l, r, { sortKeys: sort }]);
      setResult(res);
      if (res.ok) {
        const total = res.counts.added + res.counts.removed + res.counts.changed;
        onStatus({
          kind: 'valid',
          label: total === 0 ? t('diff.identical') : `${total} ${t('diff.summary')}`,
          meta: [
            `+${res.counts.added}`,
            `-${res.counts.removed}`,
            `~${res.counts.changed}`,
            `${res.elapsedMs.toFixed(1)} ms`,
          ],
          badge: 'Worker',
        });
      } else {
        onStatus({
          kind: 'error',
          label: `${res.side === 'left' ? t('diff.left') : t('diff.right')}: ${res.message}`,
          badge: 'Worker',
        });
      }
    },
    [workerClient, onStatus, t],
  );

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    onInputChange?.(left);
    const timer = setTimeout(() => {
      void runDiff(left, right, sortKeys);
    }, 150);

    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      void saveDraft('json-diff', left, { right });
    }, 500);

    return () => {
      clearTimeout(timer);
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [left, right, sortKeys, runDiff, onInputChange]);

  const filteredEntries = useMemo(() => {
    if (!result?.ok) return [];
    if (filter === 'all') return result.entries;
    return result.entries.filter((e) => e.kind === filter);
  }, [result, filter]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="primary" size="xs" onClick={() => void runDiff(left, right, sortKeys)}>
            {t('diff.run')}
          </Button>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => {
              setLeft(right);
              setRight(left);
            }}
          >
            <ArrowLeftRight size={12} />
            {t('diff.swap')}
          </Button>
          <label className="flex cursor-pointer items-center gap-1.5 px-1 text-[11px] text-[var(--text-secondary)]">
            <Switch checked={sortKeys} onCheckedChange={setSortKeys} aria-label={t('diff.sortKeys')} />
            <span>{t('diff.sortKeys')}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <SegmentedControl
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: t('diff.filter.all') },
              { value: 'added', label: t('diff.filter.added') },
              { value: 'removed', label: t('diff.filter.removed') },
              { value: 'changed', label: t('diff.filter.changed') },
            ]}
          />
          <Button
            variant="ghost"
            size="xs"
            onClick={() => {
              setLeft('');
              setRight('');
            }}
            title={t('json.action.clear')}
          >
            <Trash2 size={12} />
          </Button>
        </div>
      </div>

      {/* Input editors */}
      <div
        className={cn(
          'grid min-h-0 flex-[0.52] gap-2',
          mode === 'workspace' ? 'grid-cols-2' : 'grid-cols-1 grid-rows-2',
        )}
      >
        <div className="flex min-h-0 flex-col gap-1">
          <div className="px-0.5 text-[11px] text-[var(--text-secondary)]">{t('diff.left')}</div>
          <div className="min-h-0 flex-1">
            <CodeEditor value={left} onChange={setLeft} language="json" data-testid="diff-left-editor" />
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-1">
          <div className="px-0.5 text-[11px] text-[var(--text-secondary)]">{t('diff.right')}</div>
          <div className="min-h-0 flex-1">
            <CodeEditor value={right} onChange={setRight} language="json" data-testid="diff-right-editor" />
          </div>
        </div>
      </div>

      {/* Diff output */}
      <div className="flex min-h-0 flex-[0.48] flex-col overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2">
          <SegmentedControl
            value={outTab}
            onChange={setOutTab}
            options={[
              { value: 'paths', label: t('diff.tab.paths') },
              { value: 'lines', label: t('diff.tab.lines') },
            ]}
          />
          {result?.ok && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular">
              <Badge variant="success">+{result.counts.added}</Badge>
              <Badge variant="danger">-{result.counts.removed}</Badge>
              <Badge variant="accent">~{result.counts.changed}</Badge>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-1.5 font-mono text-[12px]">
          {result && !result.ok && (
            <div className="p-2 text-[var(--danger)]">
              {result.side === 'left' ? t('diff.left') : t('diff.right')}: {result.message}
            </div>
          )}

          {result?.ok && outTab === 'paths' && (
            filteredEntries.length === 0 ? (
              <div className="py-6 text-center font-sans text-[12px] text-[var(--text-tertiary)]">
                {t('diff.identical')}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {filteredEntries.map((entry, idx) => (
                  <div
                    key={`${entry.path}-${idx}`}
                    className="group ts-hover-row flex items-center justify-between gap-2 px-2 py-1.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={
                            entry.kind === 'added'
                              ? 'success'
                              : entry.kind === 'removed'
                                ? 'danger'
                                : 'accent'
                          }
                        >
                          {t(`diff.filter.${entry.kind}` as Parameters<typeof t>[0])}
                        </Badge>
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {entry.path}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px]">
                        {entry.left !== undefined && (
                          <span className="text-[var(--danger)]">- {entry.left}</span>
                        )}
                        {entry.right !== undefined && (
                          <span className="text-[var(--success)]">+ {entry.right}</span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => void copyText(entry.path)}
                      className="opacity-0 group-hover:opacity-100"
                    >
                      <Copy size={11} />
                    </Button>
                  </div>
                ))}
              </div>
            )
          )}

          {result?.ok && outTab === 'lines' && (
            <div className="space-y-0.5">
              {result.lines.map((row, idx) => (
                <div
                  key={idx}
                  className={cn(
                    'flex gap-2 px-2 py-0.5 whitespace-pre',
                    row.kind === 'add' && 'bg-[var(--success-soft)] text-[var(--success)]',
                    row.kind === 'del' && 'bg-[var(--danger-soft)] text-[var(--danger)]',
                  )}
                >
                  <span className="w-4 shrink-0 select-none text-[var(--text-tertiary)]">
                    {row.kind === 'add' ? '+' : row.kind === 'del' ? '-' : ' '}
                  </span>
                  <span>{row.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
