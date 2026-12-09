import type { ToolPlugin } from '@/src/core/plugin/types';

const pageMonkeyPlugin: ToolPlugin = {
  id: 'page-monkey',
  defaultMode: 'workspace',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default pageMonkeyPlugin;
