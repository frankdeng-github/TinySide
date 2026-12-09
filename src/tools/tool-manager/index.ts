import type { ToolPlugin } from '@/src/core/plugin/types';

const toolManagerPlugin: ToolPlugin = {
  id: 'tool-manager',
  defaultMode: 'workspace',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default toolManagerPlugin;
