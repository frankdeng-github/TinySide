import { Copy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { Button } from '@/src/core/ui/primitives';
import { CRON_PRESETS, parseCron } from './core';

export default function CrontabView({ initialInput, onStatus, onInputChange }: ToolViewProps) {
  const { t, locale } = useT();
  const [expr, setExpr] = useState(initialInput ?? '*/5 * * * *');

  const result = useMemo(() => parseCron(expr, locale), [expr, locale]);

  useEffect(() => {
    onInputChange?.(expr);
    if (result.ok) {
      onStatus({ kind: 'valid', label: result.description });
    } else {
      onStatus({ kind: 'error', label: result.error });
    }
  }, [expr, result, onStatus, onInputChange]);

  const copyText = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(t('copied'));
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="space-y-1.5">
        <label className="text-[12px] font-medium text-[var(--text-secondary)]">
          {t('cron.expr')}
        </label>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            data-testid="cron-input"
            className="h-9 min-w-0 flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-[13px]"
          />
          <Button variant="ghost" size="icon" onClick={() => void copyText(expr)}>
            <Copy size={13} />
          </Button>
        </div>

        <div className="flex flex-wrap gap-1">
          {CRON_PRESETS.map((p) => (
            <Button key={p.expr} variant="secondary" size="xs" onClick={() => setExpr(p.expr)}>
              {t(`cron.preset.${p.id}` as Parameters<typeof t>[0])}
            </Button>
          ))}
        </div>
      </div>

      {result.ok ? (
        <>
          <div className="rounded-[8px] border border-[var(--border-subtle)] bg-[var(--accent-soft)] p-2.5 text-[13px] font-medium text-[var(--accent)]">
            {result.description}
          </div>

          <div className="space-y-1">
            <div className="text-[12px] font-medium text-[var(--text-secondary)]">
              {t('cron.nextRuns')}
            </div>
            <div className="divide-y divide-[var(--border-subtle)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {result.nextRuns.map((run, i) => (
                <div key={i} className="flex h-7 items-center justify-between px-2.5 font-mono-tabular text-[12px]">
                  <span className="text-[var(--text-tertiary)]">#{i + 1}</span>
                  <span>{run} UTC</span>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="font-mono text-[12px] text-[var(--danger)]">{result.error}</div>
      )}
    </div>
  );
}
