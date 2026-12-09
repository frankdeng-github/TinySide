import type { ToolPlugin } from '@/src/core/plugin/types';

const markdownNotesPlugin: ToolPlugin = {
  id: 'markdown-notes',
  defaultMode: 'workspace',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default markdownNotesPlugin;
