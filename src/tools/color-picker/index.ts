import type { ToolPlugin } from '@/src/core/plugin/types';

const colorPickerPlugin: ToolPlugin = {
  id: 'color-picker',
  defaultMode: 'sidepanel',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default colorPickerPlugin;
