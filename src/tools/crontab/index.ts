import type { ToolPlugin } from '@/src/core/plugin/types';

const crontabPlugin: ToolPlugin = {
  id: 'crontab',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const t = input.trim();
    if (!t || t.length > 100) return null;
    const parts = t.split(/\s+/);
    if (parts.length !== 5 && parts.length !== 6) return null;
    if (!parts.every((p) => /^[\d*/,-]+$/.test(p))) return null;
    if (!t.includes('*') && !t.includes('/')) return null;
    return { score: 0.85, preview: 'Crontab' };
  },
  loadComponent: () => import('./view'),
};

export default crontabPlugin;
