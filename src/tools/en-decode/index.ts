import type { ToolPlugin } from '@/src/core/plugin/types';

const enDecodePlugin: ToolPlugin = {
  id: 'en-decode',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const t = input.trim();
    if (!t || t.length > 50_000) return null;

    if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(t)) {
      return { score: 0.98, preview: 'JWT' };
    }
    if (/\\u[0-9a-fA-F]{4}/.test(t)) {
      return { score: 0.82, preview: 'Unicode' };
    }
    if ((t.match(/%[0-9A-Fa-f]{2}/g)?.length ?? 0) >= 2) {
      return { score: 0.78, preview: 'URL' };
    }
    if (
      t.length >= 16 &&
      t.length % 4 === 0 &&
      /^[A-Za-z0-9+/]+=*$/.test(t) &&
      (/[A-Z]/.test(t) && /[a-z]/.test(t))
    ) {
      return { score: 0.65, preview: 'Base64' };
    }

    return null;
  },
  loadComponent: () => import('./view'),
};

export default enDecodePlugin;
