import type { ToolPlugin } from '@/src/core/plugin/types';

const dataMockPlugin: ToolPlugin = {
  id: 'data-mock',
  defaultMode: 'sidepanel',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default dataMockPlugin;
