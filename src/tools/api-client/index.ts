import type { ToolPlugin } from '@/src/core/plugin/types';

const apiClientPlugin: ToolPlugin = {
  id: 'api-client',
  defaultMode: 'workspace',
  detect(input: string) {
    const t = input.trim();
    if (!t || t.length > 2048) return null;
    if (/^wss?:\/\/\S+$/i.test(t)) {
      return { score: 0.85, preview: 'WebSocket' };
    }
    if (/^https?:\/\/\S+$/i.test(t)) {
      return { score: 0.6, preview: 'HTTP' };
    }
    return null;
  },
  loadComponent: () => import('./view'),
};

export default apiClientPlugin;
