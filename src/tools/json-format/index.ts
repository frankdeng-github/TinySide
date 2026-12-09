import type { ToolPlugin } from '@/src/core/plugin/types';

const jsonFormatPlugin: ToolPlugin = {
  id: 'json-format',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const trimmed = input.trim();
    if (!trimmed) return null;
    if (trimmed.length > 50_000) {
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        return { score: 0.9, preview: `${(trimmed.length / 1024).toFixed(1)} KB` };
      }
      return null;
    }

    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      return {
        score: 0.9,
        preview: trimmed.slice(0, 32).replace(/\s+/g, ' '),
      };
    }

    if (trimmed.startsWith('"{\\"') || trimmed.startsWith('"[\\"')) {
      return { score: 0.7, preview: 'Escaped JSON' };
    }

    return null;
  },
  loadComponent: () => import('./view'),
};

export default jsonFormatPlugin;
