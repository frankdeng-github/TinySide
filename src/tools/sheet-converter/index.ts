import type { ToolPlugin } from '@/src/core/plugin/types';

const sheetConverterPlugin: ToolPlugin = {
  id: 'sheet-converter',
  defaultMode: 'workspace',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default sheetConverterPlugin;
