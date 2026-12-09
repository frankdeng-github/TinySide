import type { ToolPlugin } from '@/src/core/plugin/types';

const radixColorPlugin: ToolPlugin = {
  id: 'radix-color',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const t = input.trim();
    if (!t || t.length > 64) return null;

    if (
      /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(t) ||
      /^(?:rgba?|hsla?|oklch)\(/i.test(t)
    ) {
      return { score: 0.92, preview: t };
    }

    if (/^0x[0-9a-fA-F]{2,}$/i.test(t) || /^0b[01]{4,}$/i.test(t)) {
      return { score: 0.78, preview: 'Radix' };
    }

    return null;
  },
  loadComponent: () => import('./view'),
};

export default radixColorPlugin;
