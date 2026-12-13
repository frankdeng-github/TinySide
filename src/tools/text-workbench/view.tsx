import { ArrowDownUp, ArrowLeftRight, Copy, Eraser } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Badge, Button, SegmentedControl } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import { createWorkerClient } from '@/src/core/workers/rpc';
import {
  analyzeTextStats,
  formatUnifiedDiff,
  type TextDiffResult,
  type TextStats,
  type TextTransformOp,
} from './core';
import type { TextWorkbenchWorkerApi } from './worker';

type WorkbenchTab = 'diff' | 'transform';

const SAMPLE_LEFT = `name = tinyside
version = 0.1.0
tools = 24
offline = true`;

const SAMPLE_RIGHT = `name = tinyside
version = 0.2.0
tools = 27
offline = true
pdf_local = true`;

const SAMPLE_TRANSFORM = `  user_profile_id
orderTotalAmount
  user_profile_id

kebab-case-item
HTTP_STATUS_CODE`;

export default function TextWorkbenchView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [tab, setTab] = useState<WorkbenchTab>(initialInput ? 'transform' : 'diff');

  // Diff state
  const [leftText, setLeftText] = useState(SAMPLE_LEFT);
  const [rightText, setRightText] = useState(SAMPLE_RIGHT);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [changesOnly, setChangesOnly] = useState(false);
  const [diffResult, setDiffResult] = useState<TextDiffResult | null>(null);

  // Transform state
  const [sourceText, setSourceText] = useState(initialInput ?? SAMPLE_TRANSFORM);
  const [outputText, setOutputText] = useState(initialInput ?? SAMPLE_TRANSFORM);
  const [stats, setStats] = useState<TextStats>(() =>
    analyzeTextStats(initialInput ?? SAMPLE_TRANSFORM),
  );
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [filterRegex, setFilterRegex] = useState(false);
  const [delimiter, setDelimiter] = useState(', ');

  const workerRef = useRef<ReturnType<typeof createWorkerClient<TextWorkbenchWorkerApi>> | null>(
    null,
  );

  const getWorker = () => {
    if (!workerRef.current) {
      workerRef.current = createWorkerClient<TextWorkbenchWorkerApi>(
        () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { timeoutMs: 10_000 },
      );
    }
    return workerRef.current;
  };

  useEffect(() => {
    return () => {
      workerRef.current?.dispose();
      workerRef.current = null;
    };
  }, []);

  // Run diff inside Web Worker
  useEffect(() => {
    if (tab !== 'diff') return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void getWorker()
        .call('computeTextDiff', [leftText, rightText, { ignoreWhitespace, ignoreCase }])
        .then((res) => {
          if (!cancelled) setDiffResult(res);
        })
        .catch(() => {
          // ignore superseded worker calls
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, leftText, rightText, ignoreWhitespace, ignoreCase]);

  // Update stats inside Web Worker for large payloads
  useEffect(() => {
    if (tab !== 'transform') return;
    onInputChange?.(sourceText);
    let cancelled = false;
    const timer = setTimeout(() => {
      void getWorker()
        .call('analyzeTextStats', [sourceText])
        .then((res) => {
          if (!cancelled) setStats(res);
        })
        .catch(() => {
          // ignore
        });
    }, 80);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, sourceText, onInputChange]);

  useEffect(() => {
    if (tab === 'diff') {
      if (!diffResult) {
        onStatus({ kind: 'idle', label: t('textWb.tab.diff') });
        return;
      }
      onStatus({
        kind: diffResult.added === 0 && diffResult.removed === 0 ? 'valid' : 'info',
        label: `+${diffResult.added} / -${diffResult.removed}`,
        meta: [`${diffResult.unchanged} ${t('textWb.unchanged')}`, `${diffResult.elapsedMs.toFixed(1)} ms`],
      });
      return;
    }
    onStatus({
      kind: 'valid',
      label: `${stats.lines} ${t('textWb.lines')} · ${stats.chars} ${t('textWb.chars')}`,
      meta: [`${stats.words} ${t('textWb.words')}`, `~${stats.estimatedTokens} tok`],
    });
  }, [tab, diffResult, stats, onStatus, t]);

  const visibleDiffEntries = useMemo(() => {
    if (!diffResult) return [];
    return changesOnly
      ? diffResult.entries.filter((e) => e.kind !== 'unchanged')
      : diffResult.entries;
  }, [diffResult, changesOnly]);

  const runTransform = async (op: TextTransformOp) => {
    try {
      const res = await getWorker().call('transformText', [sourceText, op]);
      setOutputText(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const runAffix = async () => {
    const res = await getWorker().call('affixLines', [sourceText, prefix, suffix]);
    setOutputText(res);
  };

  const runFilter = async (filterMode: 'keep' | 'remove') => {
    const res = await getWorker().call('filterLines', [
      sourceText,
      filterQuery,
      filterMode,
      filterRegex,
    ]);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setOutputText(res.text);
  };

  const runJoinOrSplit = async (kind: 'join' | 'split') => {
    const res =
      kind === 'join'
        ? await getWorker().call('joinLines', [sourceText, delimiter])
        : await getWorker().call('splitToLines', [sourceText, delimiter]);
    setOutputText(res);
  };

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const lineOps: Array<{ op: TextTransformOp; label: string }> = [
    { op: 'trim-lines', label: t('textWb.op.trim') },
    { op: 'remove-blank', label: t('textWb.op.removeBlank') },
    { op: 'dedupe', label: t('textWb.op.dedupe') },
    { op: 'sort-asc', label: t('textWb.op.sortAsc') },
    { op: 'sort-desc', label: t('textWb.op.sortDesc') },
    { op: 'sort-numeric', label: t('textWb.op.sortNum') },
    { op: 'sort-length', label: t('textWb.op.sortLen') },
    { op: 'reverse-lines', label: t('textWb.op.reverse') },
    { op: 'add-line-numbers', label: t('textWb.op.lineNum') },
  ];

  const caseOps: Array<{ op: TextTransformOp; label: string }> = [
    { op: 'upper', label: 'UPPER' },
    { op: 'lower', label: 'lower' },
    { op: 'title', label: 'Title Case' },
    { op: 'camel', label: 'camelCase' },
    { op: 'pascal', label: 'PascalCase' },
    { op: 'snake', label: 'snake_case' },
    { op: 'kebab', label: 'kebab-case' },
    { op: 'constant', label: 'CONST_CASE' },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'diff', label: t('textWb.tab.diff') },
            { value: 'transform', label: t('textWb.tab.transform') },
          ]}
        />

        {tab === 'diff' ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <label className="flex cursor-pointer items-center gap-1 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={ignoreWhitespace}
                onChange={(e) => setIgnoreWhitespace(e.target.checked)}
              />
              {t('textWb.ignoreWs')}
            </label>
            <label className="flex cursor-pointer items-center gap-1 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={ignoreCase}
                onChange={(e) => setIgnoreCase(e.target.checked)}
              />
              {t('textWb.ignoreCase')}
            </label>
            <label className="flex cursor-pointer items-center gap-1 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={changesOnly}
                onChange={(e) => setChangesOnly(e.target.checked)}
              />
              {t('textWb.changesOnly')}
            </label>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setLeftText(rightText);
                setRightText(leftText);
              }}
            >
              <ArrowLeftRight size={11} />
              {t('textWb.swap')}
            </Button>
            <Button
              variant="secondary"
              size="xs"
              disabled={!diffResult}
              onClick={() => diffResult && void copyText(formatUnifiedDiff(diffResult.entries))}
            >
              <Copy size={11} />
              {t('textWb.copyDiff')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1 text-[10.5px]">
            <Badge variant="muted">
              {stats.chars} {t('textWb.chars')}
            </Badge>
            <Badge variant="muted">
              {stats.words} {t('textWb.words')}
            </Badge>
            <Badge variant="muted">
              {stats.lines} {t('textWb.lines')}
            </Badge>
            <Badge variant="accent">~{stats.estimatedTokens} tokens</Badge>
          </div>
        )}
      </div>

      {tab === 'diff' ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div
            className={
              mode === 'workspace'
                ? 'grid min-h-[150px] flex-[0.44] grid-cols-2 gap-2'
                : 'grid min-h-[140px] flex-[0.42] grid-cols-1 gap-1.5'
            }
          >
            <textarea
              value={leftText}
              onChange={(e) => setLeftText(e.target.value)}
              placeholder={t('textWb.leftPlaceholder')}
              data-testid="text-diff-left"
              className="min-h-0 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[11.5px] focus:outline-none"
            />
            <textarea
              value={rightText}
              onChange={(e) => setRightText(e.target.value)}
              placeholder={t('textWb.rightPlaceholder')}
              data-testid="text-diff-right"
              className="min-h-0 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[11.5px] focus:outline-none"
            />
          </div>

          <div className="min-h-0 flex-[0.56] overflow-auto rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] font-mono text-[11.5px]">
            {visibleDiffEntries.length === 0 ? (
              <div className="p-4 text-center text-[12px] text-[var(--text-tertiary)]">
                {t('textWb.identical')}
              </div>
            ) : (
              visibleDiffEntries.map((entry, idx) => (
                <div
                  key={idx}
                  className={
                    entry.kind === 'added'
                      ? 'flex bg-[var(--success-soft)] text-[var(--success)]'
                      : entry.kind === 'removed'
                        ? 'flex bg-[var(--danger-soft)] text-[var(--danger)]'
                        : 'flex text-[var(--text-secondary)]'
                  }
                >
                  <span className="w-8 shrink-0 select-none border-r border-[var(--border-subtle)] px-1 text-right text-[10px] opacity-65">
                    {entry.leftLine ?? ''}
                  </span>
                  <span className="w-8 shrink-0 select-none border-r border-[var(--border-subtle)] px-1 text-right text-[10px] opacity-65">
                    {entry.rightLine ?? ''}
                  </span>
                  <span className="w-5 shrink-0 select-none text-center font-bold">
                    {entry.kind === 'added' ? '+' : entry.kind === 'removed' ? '-' : ' '}
                  </span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-all pr-2">
                    {entry.line || ' '}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="space-y-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-2">
            <div className="flex flex-wrap gap-1">
              {lineOps.map((item) => (
                <Button
                  key={item.op}
                  variant="secondary"
                  size="xs"
                  onClick={() => void runTransform(item.op)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {caseOps.map((item) => (
                <Button
                  key={item.op}
                  variant="ghost"
                  size="xs"
                  className="font-mono"
                  onClick={() => void runTransform(item.op)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
              <input
                type="text"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder={t('textWb.prefix')}
                className="h-6 w-20 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono text-[11px]"
              />
              <input
                type="text"
                value={suffix}
                onChange={(e) => setSuffix(e.target.value)}
                placeholder={t('textWb.suffix')}
                className="h-6 w-20 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono text-[11px]"
              />
              <Button variant="secondary" size="xs" onClick={() => void runAffix()}>
                {t('textWb.applyAffix')}
              </Button>

              <span className="mx-0.5 text-[var(--border-subtle)]">|</span>

              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={t('textWb.filterPlaceholder')}
                className="h-6 w-28 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono text-[11px]"
              />
              <label className="flex cursor-pointer items-center gap-1 text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={filterRegex}
                  onChange={(e) => setFilterRegex(e.target.checked)}
                />
                Re
              </label>
              <Button variant="secondary" size="xs" onClick={() => void runFilter('keep')}>
                {t('textWb.keepMatch')}
              </Button>
              <Button variant="secondary" size="xs" onClick={() => void runFilter('remove')}>
                {t('textWb.removeMatch')}
              </Button>

              <span className="mx-0.5 text-[var(--border-subtle)]">|</span>

              <input
                type="text"
                value={delimiter}
                onChange={(e) => setDelimiter(e.target.value)}
                placeholder=", "
                className="h-6 w-14 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 font-mono text-[11px]"
              />
              <Button variant="secondary" size="xs" onClick={() => void runJoinOrSplit('join')}>
                {t('textWb.join')}
              </Button>
              <Button variant="secondary" size="xs" onClick={() => void runJoinOrSplit('split')}>
                {t('textWb.split')}
              </Button>
            </div>
          </div>

          <SplitPane
            mode={mode}
            defaultRatio={0.5}
            left={
              <div className="flex min-h-0 flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                  <span>{t('json.pane.input')}</span>
                  <Button variant="ghost" size="xs" onClick={() => setSourceText('')}>
                    <Eraser size={11} />
                    {t('json.action.clear')}
                  </Button>
                </div>
                <textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  data-testid="text-transform-input"
                  className="min-h-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 font-mono text-[11.5px] focus:outline-none"
                />
              </div>
            }
            right={
              <div className="flex min-h-0 flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                  <span>{t('json.pane.output')}</span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setSourceText(outputText)}
                      title={t('textWb.useAsInput')}
                    >
                      <ArrowDownUp size={11} />
                      {t('textWb.useAsInput')}
                    </Button>
                    <Button variant="secondary" size="xs" onClick={() => void copyText(outputText)}>
                      <Copy size={11} />
                      {t('json.action.copy')}
                    </Button>
                  </div>
                </div>
                <textarea
                  readOnly
                  value={outputText}
                  data-testid="text-transform-output"
                  className="min-h-0 flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 font-mono text-[11.5px] focus:outline-none"
                />
              </div>
            }
          />
        </div>
      )}
    </div>
  );
}
