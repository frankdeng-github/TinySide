import { ChevronDown, ChevronRight, Copy, Pause, Play } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { loadDraft, saveDraft } from '@/src/core/storage/db';
import { settingsStorage } from '@/src/core/storage/settings';
import { cn } from '@/src/core/ui/cn';
import { Badge, Button, SegmentedControl } from '@/src/core/ui/primitives';
import {
  addDuration,
  formatAllOutputs,
  formatInTimezone,
  generateCodeSnippet,
  parseTimestampInput,
  type CodegenLang,
  type DurationUnit,
} from './core';

const DEFAULT_PINNED_TZS = [
  'UTC',
  'Asia/Shanghai',
  'America/New_York',
  'Europe/London',
  'Asia/Tokyo',
];

const CODEGEN_LANGS: Array<{ id: CodegenLang; label: string }> = [
  { id: 'js', label: 'JS' },
  { id: 'python', label: 'Python' },
  { id: 'go', label: 'Go' },
  { id: 'java', label: 'Java' },
  { id: 'rust', label: 'Rust' },
  { id: 'sql', label: 'SQL' },
  { id: 'shell', label: 'Shell' },
];

export default function DatetimeCalcView({
  mode,
  initialInput,
  onStatus,
  onInputChange,
}: ToolViewProps) {
  const { t, locale } = useT();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [paused, setPaused] = useState(false);
  const [input, setInput] = useState(() => initialInput ?? String(Date.now()));
  const [timezone, setTimezone] = useState<string>('auto');
  const [calcSign, setCalcSign] = useState<'+' | '-'>('+');
  const [calcAmount, setCalcAmount] = useState<number>(30);
  const [calcUnit, setCalcUnit] = useState<DurationUnit>('days');
  const [codegenOpen, setCodegenOpen] = useState(false);
  const [codegenLang, setCodegenLang] = useState<CodegenLang>('js');

  const timezones = useMemo(() => {
    try {
      return ['auto', ...Intl.supportedValuesOf('timeZone')];
    } catch {
      return ['auto', ...DEFAULT_PINNED_TZS];
    }
  }, []);

  // Live clock tick
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [paused]);

  // Load saved timezone + draft
  useEffect(() => {
    void settingsStorage.getValue().then((s) => {
      if (s.datetime.timezone) setTimezone(s.datetime.timezone);
    });
    if (initialInput !== undefined) return;
    void loadDraft('datetime-calc').then((draft) => {
      if (draft?.content) {
        setInput(draft.content);
        onInputChange?.(draft.content);
      }
    });
  }, [initialInput, onInputChange]);

  const parsed = useMemo(() => parseTimestampInput(input, timezone), [input, timezone]);
  const outputs = useMemo(
    () => (parsed ? formatAllOutputs(parsed, timezone) : null),
    [parsed, timezone],
  );

  // Sync status bar & debounced draft save
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    onInputChange?.(input);
    if (parsed && outputs) {
      onStatus({
        kind: 'valid',
        label: t(`dt.detected.${parsed.unit}` as Parameters<typeof t>[0]),
        meta: [outputs.local.slice(0, 19)],
      });
    } else if (input.trim()) {
      onStatus({ kind: 'error', label: t('dt.invalid') });
    } else {
      onStatus({ kind: 'idle', label: t('json.status.idle') });
    }

    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      void saveDraft('datetime-calc', input);
    }, 500);
    return () => {
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    };
  }, [input, parsed, outputs, onStatus, onInputChange, t]);

  const handleTimezoneChange = async (nextTz: string) => {
    setTimezone(nextTz);
    const current = await settingsStorage.getValue();
    await settingsStorage.setValue({
      ...current,
      datetime: { ...current.datetime, timezone: nextTz },
    });
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const baseCalcMs = parsed?.unixMs ?? nowMs;
  const calcResultMs = useMemo(
    () => addDuration(baseCalcMs, Number.isFinite(calcAmount) ? calcAmount : 0, calcUnit, calcSign === '+' ? 1 : -1),
    [baseCalcMs, calcAmount, calcUnit, calcSign],
  );
  const calcResultText = useMemo(
    () => formatInTimezone(calcResultMs, timezone === 'auto' ? Intl.DateTimeFormat().resolvedOptions().timeZone : timezone),
    [calcResultMs, timezone],
  );

  const nowS = Math.floor(nowMs / 1000);
  const codeSnippet = generateCodeSnippet(codegenLang, baseCalcMs);

  const resultRows: Array<{ label: string; value: string }> = outputs
    ? [
        { label: t('dt.label.local'), value: outputs.local },
        { label: t('dt.label.iso'), value: outputs.iso },
        { label: t('dt.label.utc'), value: outputs.utc },
        { label: t('dt.label.unixS'), value: outputs.unixS },
        { label: t('dt.label.unixMs'), value: outputs.unixMs },
        { label: t('dt.label.filetime'), value: outputs.filetime },
        { label: t('dt.label.relative'), value: outputs.relative },
      ]
    : [];

  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-0.5',
        mode === 'workspace' && 'mx-auto w-full max-w-[780px]',
      )}
    >
      {/* Section 1: Current Time */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-[var(--text-secondary)]">
            {t('dt.currentTime')}
          </span>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setPaused((p) => !p)}
            title={paused ? t('dt.resume') : t('dt.pause')}
            aria-label={paused ? t('dt.resume') : t('dt.pause')}
          >
            {paused ? <Play size={12} /> : <Pause size={12} />}
          </Button>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex h-10 items-center justify-between px-3">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-tabular text-[17px] font-semibold text-[var(--text-primary)]">
                {nowS}
              </span>
              <span className="text-[11px] text-[var(--text-tertiary)]">{t('dt.secondsShort')}</span>
            </div>
            <Button variant="ghost" size="icon" onClick={() => void copyText(String(nowS))}>
              <Copy size={13} />
            </Button>
          </div>

          <div className="flex h-10 items-center justify-between px-3">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-tabular text-[17px] font-semibold text-[var(--text-primary)]">
                {nowMs}
              </span>
              <span className="text-[11px] text-[var(--text-tertiary)]">{t('dt.msShort')}</span>
            </div>
            <Button variant="ghost" size="icon" onClick={() => void copyText(String(nowMs))}>
              <Copy size={13} />
            </Button>
          </div>
        </div>
      </section>

      {/* Section 2: Input & Timezone */}
      <section className="space-y-1.5">
        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
          {t('dt.input')}
        </label>
        <div className="flex h-9 items-center gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('dt.inputPlaceholder')}
            data-testid="dt-input"
            className="min-w-0 flex-1 bg-transparent font-mono-tabular text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
          />
          {parsed && (
            <Badge variant="accent">
              {t(`dt.detected.${parsed.unit}` as Parameters<typeof t>[0])}
            </Badge>
          )}
        </div>

        <select
          aria-label={t('dt.timezone')}
          value={timezone}
          onChange={(e) => void handleTimezoneChange(e.target.value)}
          className="h-8 w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
        >
          {timezones.map((tz) => (
            <option key={tz} value={tz}>
              {tz === 'auto' ? `${t('dt.tzAuto')} (${Intl.DateTimeFormat().resolvedOptions().timeZone})` : tz}
            </option>
          ))}
        </select>
      </section>

      {/* Section 3: Conversion Results (fixed 112px label column per DESIGN.md Part C) */}
      {outputs && (
        <section className="space-y-1.5">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">
            {t('dt.results')}
          </div>
          <div className="divide-y divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {resultRows.map((row) => (
              <div
                key={row.label}
                style={{ gridTemplateColumns: locale === 'zh-en' ? '156px 1fr auto' : '112px 1fr auto' }}
                className="group ts-hover-row grid h-8 items-center gap-2 px-2.5"
              >
                <span className="truncate text-[12px] text-[var(--text-secondary)]">
                  {row.label}
                </span>
                <span className="truncate text-right font-mono-tabular text-[12px] text-[var(--text-primary)]">
                  {row.value}
                </span>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => void copyText(row.value)}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                  aria-label={`${t('json.action.copy')} ${row.label}`}
                >
                  <Copy size={11} />
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Section 4: Date Arithmetic */}
      <section className="space-y-1.5">
        <div className="text-[12px] font-medium text-[var(--text-secondary)]">{t('dt.calc')}</div>
        <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <SegmentedControl
              value={calcSign}
              onChange={setCalcSign}
              options={[
                { value: '+', label: '+' },
                { value: '-', label: '-' },
              ]}
            />
            <input
              type="number"
              value={calcAmount}
              onChange={(e) => setCalcAmount(Number(e.target.value))}
              className="h-7 w-20 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono-tabular text-[12px]"
            />
            <select
              value={calcUnit}
              onChange={(e) => setCalcUnit(e.target.value as DurationUnit)}
              className="h-7 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px]"
            >
              <option value="days">{t('dt.unit.days')}</option>
              <option value="hours">{t('dt.unit.hours')}</option>
              <option value="minutes">{t('dt.unit.minutes')}</option>
              <option value="seconds">{t('dt.unit.seconds')}</option>
            </select>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
            <span className="text-[12px] text-[var(--text-secondary)]">{t('dt.calcResult')}</span>
            <button
              type="button"
              onClick={() => void copyText(calcResultText)}
              className="cursor-pointer font-mono-tabular text-[12px] font-medium text-[var(--accent)] hover:underline"
            >
              {calcResultText}
            </button>
          </div>
        </div>
      </section>

      {/* Section 5: Collapsible Codegen */}
      <section className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <button
          type="button"
          onClick={() => setCodegenOpen((o) => !o)}
          className="flex h-9 w-full cursor-pointer items-center justify-between px-2.5 text-[12px] font-medium text-[var(--text-primary)]"
        >
          <span className="flex items-center gap-1.5">
            {codegenOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            {t('dt.codegen')}
          </span>
          <div className="flex items-center gap-1">
            {CODEGEN_LANGS.slice(0, 4).map((l) => (
              <span
                key={l.id}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
              >
                {l.label}
              </span>
            ))}
          </div>
        </button>

        {codegenOpen && (
          <div className="space-y-2 border-t border-[var(--border-subtle)] p-2.5">
            <div className="flex flex-wrap gap-1">
              {CODEGEN_LANGS.map((l) => (
                <Button
                  key={l.id}
                  variant={codegenLang === l.id ? 'primary' : 'secondary'}
                  size="xs"
                  onClick={() => setCodegenLang(l.id)}
                >
                  {l.label}
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-2">
              <code className="truncate font-mono text-[11px] text-[var(--text-primary)]">
                {codeSnippet}
              </code>
              <Button variant="ghost" size="xs" onClick={() => void copyText(codeSnippet)}>
                <Copy size={12} />
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
