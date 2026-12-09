import type { ToolPlugin } from '@/src/core/plugin/types';

const EPOCH_DIFF_100NS = 116444736000000000n;

function previewMs(ms: number): string | undefined {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

const datetimeCalcPlugin: ToolPlugin = {
  id: 'datetime-calc',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 64) return null;

    if (/^-?\d+$/.test(trimmed)) {
      const len = trimmed.startsWith('-') ? trimmed.length - 1 : trimmed.length;
      if (len === 10) {
        return { score: 0.95, preview: previewMs(Number(trimmed) * 1000) };
      }
      if (len === 13) {
        return { score: 0.95, preview: previewMs(Number(trimmed)) };
      }
      if (len === 16) {
        return { score: 0.65, preview: previewMs(Math.trunc(Number(trimmed) / 1000)) };
      }
      if (len === 18) {
        const ft = BigInt(trimmed);
        if (ft >= 116444736000000000n && ft <= 200000000000000000n) {
          const ms = Number((ft - EPOCH_DIFF_100NS) / 10000n);
          return { score: 0.7, preview: previewMs(ms) };
        }
      }
      return null;
    }

    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(trimmed)) {
      const ms = Date.parse(trimmed);
      if (!Number.isNaN(ms)) {
        return { score: 0.8, preview: String(ms) };
      }
    }

    return null;
  },
  loadComponent: () => import('./view'),
};

export default datetimeCalcPlugin;
