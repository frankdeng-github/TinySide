import { Copy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { loadDraft, saveDraft } from '@/src/core/storage/db';
import { cn } from '@/src/core/ui/cn';
import { Badge, Button, SegmentedControl } from '@/src/core/ui/primitives';
import { SplitPane } from '@/src/core/ui/SplitPane';
import { createWorkerClient, WorkerTimeoutError } from '@/src/core/workers/rpc';
import { REGEX_TEMPLATES, type RegexRunResult } from './core';
import type { RegexpWorkerApi } from './worker';

const FLAG_LIST = ['g', 'i', 'm', 's', 'u'] as const;

export default function RegexpTesterView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t } = useT();
  const [pattern, setPattern] = useState(() => {
    if (initialInput && /^\/(.+)\/([gimsu]*)$/.test(initialInput.trim())) {
      return RegExp.$1;
    }
    return '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})';
  });
  const [flags, setFlags] = useState('g');
  const [testText, setTestText] = useState(
    'Dates: 2026-12-09 and 2027-01-15 in TinySide.',
  );
  const [replacement, setReplacement] = useState('$1/$2/$3');
  const [outTab, setOutTab] = useState<'matches' | 'replace'>('matches');
  const [result, setResult] = useState<RegexRunResult | null>(null);
  const [timedOut, setTimedOut] = useState(false);

  const workerClient = useMemo(
    () =>
      createWorkerClient<RegexpWorkerApi>(
        () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { timeoutMs: 1500 },
      ),
    [],
  );

  useEffect(() => () => workerClient.dispose(), [workerClient]);

  useEffect(() => {
    if (initialInput !== undefined) return;
    void loadDraft('regexp-tester').then((draft) => {
      if (draft?.content) setTestText(draft.content);
      if (typeof draft?.meta?.pattern === 'string') setPattern(draft.meta.pattern);
      if (typeof draft?.meta?.flags === 'string') setFlags(draft.meta.flags);
    });
  }, [initialInput]);

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    onInputChange?.(testText);
    const timer = setTimeout(() => {
      setTimedOut(false);
      void workerClient
        .call('runRegex', [
          pattern,
          flags,
          testText,
          outTab === 'replace' ? replacement : undefined,
        ])
        .then((res) => {
          setResult(res);
          if (res.ok) {
            onStatus({
              kind: 'valid',
              label: `${res.matches.length} ${t('regex.matchesCount')}`,
              meta: [`${res.elapsedMs.toFixed(1)} ms`],
              badge: 'Worker',
            });
          } else {
            onStatus({ kind: 'error', label: res.error, badge: 'Worker' });
          }
        })
        .catch((err) => {
          if (err instanceof WorkerTimeoutError) {
            setTimedOut(true);
            onStatus({ kind: 'error', label: t('regex.timeout'), badge: 'Worker' });
          }
        });
    }, 100);

    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      void saveDraft('regexp-tester', testText, { pattern, flags });
    }, 500);

    return () => {
      clearTimeout(timer);
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [pattern, flags, testText, replacement, outTab, workerClient, onStatus, onInputChange, t]);

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : prev + f));
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const leftPane = (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex h-6 items-center justify-between px-0.5 text-[11px] text-[var(--text-secondary)]">
        <span>{t('regex.testText')}</span>
      </div>
      <textarea
        value={testText}
        onChange={(e) => setTestText(e.target.value)}
        data-testid="regex-text-input"
        className="min-h-[90px] flex-1 resize-none rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-mono text-[12px] text-[var(--text-primary)] focus:outline-none"
      />
      <div className="max-h-[120px] min-h-[56px] overflow-auto rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 font-mono text-[12px] whitespace-pre-wrap break-all">
        {result?.ok &&
          result.segments.map((seg, i) =>
            seg.isMatch ? (
              <mark
                key={i}
                className="rounded-[3px] bg-[var(--accent-soft)] px-0.5 text-[var(--accent)]"
              >
                {seg.text}
              </mark>
            ) : (
              <span key={i}>{seg.text}</span>
            ),
          )}
      </div>
    </div>
  );

  const rightPane = (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2">
        <SegmentedControl
          value={outTab}
          onChange={setOutTab}
          options={[
            { value: 'matches', label: t('regex.tab.matches') },
            { value: 'replace', label: t('regex.tab.replace') },
          ]}
        />
        {timedOut && <Badge variant="danger">{t('regex.timeout')}</Badge>}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2 text-[12px]">
        {result && !result.ok && (
          <div className="font-mono text-[var(--danger)]">{result.error}</div>
        )}

        {outTab === 'matches' && result?.ok && (
          result.matches.length === 0 ? (
            <div className="py-6 text-center text-[var(--text-tertiary)]">{t('regex.noMatches')}</div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {result.matches.map((m, idx) => (
                <div key={idx} className="space-y-1 py-1.5 font-mono text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--accent)]">
                      #{idx + 1} [{m.index}:{m.end}]
                    </span>
                    <span className="truncate text-[var(--text-primary)]">{m.text}</span>
                  </div>
                  {m.captures.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pl-2 text-[10px] text-[var(--text-secondary)]">
                      {m.captures.map((cap, ci) => (
                        <span
                          key={ci}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5"
                        >
                          ${ci + 1}: {cap}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        {outTab === 'replace' && (
          <div className="flex h-full flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={replacement}
                onChange={(e) => setReplacement(e.target.value)}
                placeholder={t('regex.replacement')}
                className="h-7 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono text-[12px]"
              />
              {result?.ok && result.replaced !== undefined && (
                <Button variant="ghost" size="xs" onClick={() => void copyText(result.replaced!)}>
                  <Copy size={12} />
                </Button>
              )}
            </div>
            <pre className="min-h-0 flex-1 overflow-auto rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 font-mono text-[12px] whitespace-pre-wrap">
              {result?.ok ? result.replaced : ''}
            </pre>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1.5">
        <div className="flex h-7 min-w-[180px] flex-1 items-center gap-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 font-mono text-[12px]">
          <span className="text-[var(--text-tertiary)]">/</span>
          <input
            type="text"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder={t('regex.pattern')}
            data-testid="regex-pattern-input"
            className="min-w-0 flex-1 bg-transparent text-[var(--text-primary)] focus:outline-none"
          />
          <span className="text-[var(--text-tertiary)]">/{flags}</span>
        </div>

        <div className="flex items-center gap-0.5">
          {FLAG_LIST.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => toggleFlag(f)}
              className={cn(
                'h-7 w-6 cursor-pointer rounded-[4px] font-mono text-[11px] font-medium',
                flags.includes(f)
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-tertiary)] hover:bg-[var(--bg-surface)]',
              )}
            >
              {f}
            </button>
          ))}
        </div>

        <select
          aria-label={t('regex.templates')}
          value=""
          onChange={(e) => {
            const tpl = REGEX_TEMPLATES.find((x) => x.id === e.target.value);
            if (tpl) {
              setPattern(tpl.pattern);
              setFlags(tpl.flags);
              setTestText(tpl.sample);
            }
          }}
          className="h-7 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] text-[var(--text-primary)]"
        >
          <option value="" disabled>
            {t('regex.templates')}
          </option>
          {REGEX_TEMPLATES.map((tpl) => {
            const tplKeyMap: Record<string, Parameters<typeof t>[0]> = {
              email: 'regex.tpl.email',
              'cn-mobile': 'regex.tpl.cnMobile',
              url: 'regex.tpl.url',
              ipv4: 'regex.tpl.ipv4',
              'iso-date': 'regex.tpl.isoDate',
              semver: 'regex.tpl.semver',
              'hex-color': 'regex.tpl.hexColor',
              'cn-id': 'regex.tpl.cnId',
            };
            const key = tplKeyMap[tpl.id];
            return (
              <option key={tpl.id} value={tpl.id}>
                {key ? t(key) : tpl.label}
              </option>
            );
          })}
        </select>
      </div>

      <SplitPane mode={mode} left={leftPane} right={rightPane} />
    </div>
  );
}
