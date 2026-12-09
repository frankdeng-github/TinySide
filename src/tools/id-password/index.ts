import type { ToolPlugin } from '@/src/core/plugin/types';

const idPasswordPlugin: ToolPlugin = {
  id: 'id-password',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const t = input.trim();
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) {
      return { score: 0.72, preview: 'UUID' };
    }
    return null;
  },
  loadComponent: () => import('./view'),
};

export default idPasswordPlugin;
