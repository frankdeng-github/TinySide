import type { ToolPlugin } from '@/src/core/plugin/types';

const jsonDiffPlugin: ToolPlugin = {
  id: 'json-diff',
  defaultMode: 'workspace',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default jsonDiffPlugin;
