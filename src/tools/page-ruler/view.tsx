import { Ruler } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useT } from '@/src/core/i18n';
import { sendMessage } from '@/src/core/messaging/protocol';
import type { ToolViewProps } from '@/src/core/plugin/types';
import { showPageActionError } from '@/src/core/ui/pageActionToast';
import { Button } from '@/src/core/ui/primitives';
import { pxToRem } from './core';

export default function PageRulerView({ onStatus }: ToolViewProps) {
  const { t } = useT();
  const [px, setPx] = useState(16);
  const [rootPx, setRootPx] = useState(16);
  const [vwWidth, setVwWidth] = useState(1440);

  useEffect(() => {
    onStatus({ kind: 'idle', label: `${px}px = ${pxToRem(px, rootPx)}rem` });
  }, [px, rootPx, onStatus]);

  const toggleRuler = async () => {
    try {
      const res = await sendMessage('togglePageRuler', undefined);
      if (!res.ok) showPageActionError(res, t, toggleRuler);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const rem = pxToRem(px, rootPx);
  const vw = vwWidth > 0 ? Number(((px / vwWidth) * 100).toFixed(3)) : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <Button variant="primary" size="sm" onClick={() => void toggleRuler()} className="w-full">
          <Ruler size={14} />
          {t('ruler.toggle')}
        </Button>
        <p className="text-[11px] text-[var(--text-secondary)]">{t('ruler.hint')}</p>
      </div>

      <div className="space-y-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <div className="text-[12px] font-medium text-[var(--text-secondary)]">
          {t('ruler.unitConv')}
        </div>
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <label className="space-y-1">
            <span className="text-[var(--text-tertiary)]">px</span>
            <input
              type="number"
              value={px}
              onChange={(e) => setPx(Number(e.target.value) || 0)}
              className="h-8 w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono-tabular text-[12px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-tertiary)]">{t('ruler.rootPx')}</span>
            <input
              type="number"
              value={rootPx}
              onChange={(e) => setRootPx(Number(e.target.value) || 16)}
              className="h-8 w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono-tabular text-[12px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-tertiary)]">{t('ruler.viewportPx')}</span>
            <input
              type="number"
              value={vwWidth}
              onChange={(e) => setVwWidth(Number(e.target.value) || 1440)}
              className="h-8 w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 font-mono-tabular text-[12px]"
            />
          </label>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 font-mono-tabular text-[12px]">
          <span>{rem} rem</span>
          <span>{vw} vw</span>
        </div>
      </div>
    </div>
  );
}
