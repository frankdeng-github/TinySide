import type { ToolPlugin } from '@/src/core/plugin/types';

const pageCapturePlugin: ToolPlugin = {
  id: 'page-capture',
  defaultMode: 'workspace',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default pageCapturePlugin;
