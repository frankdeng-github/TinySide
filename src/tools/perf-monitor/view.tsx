import { Activity, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { sendMessage, type PagePerfSnapshot } from '@/src/core/messaging/protocol';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { showPageActionError } from '@/src/core/ui/pageActionToast';
import { Badge, Button } from '@/src/core/ui/primitives';
import {
  computeWaterfallSegments,
  DEMO_PERF_SNAPSHOT,
  rateVital,
} from './core';

export default function PerfMonitorView({ onStatus }: ToolViewProps) {
  const { t } = useT();
  const [snap, setSnap] = useState<PagePerfSnapshot | null>(null);

  useEffect(() => {
    if (!snap) {
      onStatus({ kind: 'idle', label: t('json.status.idle') });
      return;
    }
    onStatus({
      kind: 'valid',
      label: `TTFB ${snap.ttfb}ms`,
      meta: [
        ...(snap.lcp !== null ? [`LCP ${snap.lcp}ms`] : []),
        `CLS ${snap.cls}`,
      ],
    });
  }, [snap, onStatus, t]);

  const analyze = async () => {
    try {
      const res = await sendMessage('collectPagePerf', undefined);
      if (res.ok) {
        setSnap(res.data);
      } else {
        showPageActionError(res, t, analyze);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const segments = snap ? computeWaterfallSegments(snap.navigation) : [];
  const totalNav = Math.max(1, segments.reduce((s, x) => s + x.durationMs, 0));

  const badgeFor = (r: 'good' | 'needs-improvement' | 'poor') =>
    r === 'good' ? 'success' : r === 'needs-improvement' ? 'accent' : 'danger';

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="flex flex-wrap gap-1.5">
        <Button variant="primary" size="sm" onClick={() => void analyze()}>
          <Activity size={13} />
          {t('perf.analyze')}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          data-testid="perf-demo-btn"
          onClick={() => setSnap(DEMO_PERF_SNAPSHOT)}
        >
          <Play size={13} />
          {t('perf.demo')}
        </Button>
      </div>

      {snap && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'LCP', val: snap.lcp !== null ? `${snap.lcp} ms` : '-', rating: snap.lcp !== null ? rateVital('lcp', snap.lcp) : 'good' },
              { label: 'FCP', val: snap.fcp !== null ? `${snap.fcp} ms` : '-', rating: snap.fcp !== null ? rateVital('fcp', snap.fcp) : 'good' },
              { label: 'CLS', val: String(snap.cls), rating: rateVital('cls', snap.cls) },
              { label: 'TTFB', val: `${snap.ttfb} ms`, rating: rateVital('ttfb', snap.ttfb) },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
              >
                <div>
                  <div className="text-[11px] text-[var(--text-tertiary)]">{item.label}</div>
                  <div className="font-mono-tabular text-[15px] font-semibold">{item.val}</div>
                </div>
                <Badge variant={badgeFor(item.rating)}>
                  {t(
                    (item.rating === 'good'
                      ? 'perf.rating.good'
                      : item.rating === 'needs-improvement'
                        ? 'perf.rating.needsImprovement'
                        : 'perf.rating.poor') as Parameters<typeof t>[0],
                  )}
                </Badge>
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
            <div className="flex items-center justify-between text-[12px] font-medium text-[var(--text-secondary)]">
              <span>{t('perf.waterfall')}</span>
              <span className="font-mono-tabular text-[11px]">{snap.navigation.total} ms</span>
            </div>
            <div className="space-y-1.5">
              {segments.map((seg) => (
                <div key={seg.name} className="flex items-center gap-2 text-[11px]">
                  <span className="w-24 shrink-0 truncate text-[var(--text-secondary)]">
                    {seg.name === 'Download'
                      ? t('perf.seg.download')
                      : seg.name === 'DOM Parse'
                        ? t('perf.seg.domParse')
                        : seg.name === 'Load'
                          ? t('perf.seg.load')
                          : seg.name}
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded bg-[var(--bg-muted)]">
                    <div
                      className="h-full rounded"
                      style={{
                        width: `${Math.max(4, (seg.durationMs / totalNav) * 100)}%`,
                        backgroundColor: seg.color,
                      }}
                    />
                  </div>
                  <span className="w-12 shrink-0 text-right font-mono-tabular">
                    {seg.durationMs}ms
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
            <div className="flex items-center justify-between text-[12px] font-medium text-[var(--text-secondary)]">
              <span>{t('perf.resources')}</span>
              {snap.memoryUsedMB !== undefined && (
                <span className="font-mono-tabular text-[11px]">{t('perf.heap')} {snap.memoryUsedMB} MB</span>
              )}
            </div>
            <div className="divide-y divide-[var(--border-subtle)] text-[11px]">
              {snap.resources.slice(0, 15).map((r, i) => (
                <div key={i} className="flex items-center justify-between gap-2 py-1">
                  <span className="truncate font-mono text-[var(--text-primary)]">{r.name}</span>
                  <span className="shrink-0 font-mono-tabular text-[var(--text-secondary)]">
                    {r.duration}ms
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
