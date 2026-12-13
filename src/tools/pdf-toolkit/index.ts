import type { ToolPlugin } from '@/src/core/plugin/types';

const pdfToolkitPlugin: ToolPlugin = {
  id: 'pdf-toolkit',
  defaultMode: 'workspace',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default pdfToolkitPlugin;
