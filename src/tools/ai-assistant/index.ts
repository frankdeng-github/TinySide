import type { ToolPlugin } from '@/src/core/plugin/types';

const aiAssistantPlugin: ToolPlugin = {
  id: 'ai-assistant',
  defaultMode: 'sidepanel',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default aiAssistantPlugin;
