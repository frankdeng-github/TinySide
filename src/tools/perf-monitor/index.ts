import type { ToolPlugin } from '@/src/core/plugin/types';

const perfMonitorPlugin: ToolPlugin = {
  id: 'perf-monitor',
  defaultMode: 'sidepanel',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default perfMonitorPlugin;
