import type { ToolPlugin } from '@/src/core/plugin/types';

const regexpTesterPlugin: ToolPlugin = {
  id: 'regexp-tester',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const t = input.trim();
    if (!t || t.length > 500) return null;
    if (/^\/.+\/[gimsu]{0,5}$/.test(t)) {
      return { score: 0.75, preview: t.slice(0, 32) };
    }
    return null;
  },
  loadComponent: () => import('./view'),
};

export default regexpTesterPlugin;
