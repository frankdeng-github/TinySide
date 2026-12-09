import type { ToolPlugin } from '@/src/core/plugin/types';

const visualStudioPlugin: ToolPlugin = {
  id: 'visual-studio',
  defaultMode: 'workspace',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default visualStudioPlugin;
