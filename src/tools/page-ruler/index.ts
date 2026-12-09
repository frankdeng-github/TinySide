import type { ToolPlugin } from '@/src/core/plugin/types';

const pageRulerPlugin: ToolPlugin = {
  id: 'page-ruler',
  defaultMode: 'sidepanel',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default pageRulerPlugin;
