import type { ToolPlugin } from '@/src/core/plugin/types';

const textWorkbenchPlugin: ToolPlugin = {
  id: 'text-workbench',
  defaultMode: 'workspace',
  detect(input: string) {
    const t = input.trim();
    if (!t || t.length > 200_000) return null;
    if (
      (/^---\s+\S+\r?\n\+\+\+\s+\S+/m.test(t) && /^@@\s+-\d+/m.test(t)) ||
      /^diff --git\s+/m.test(t)
    ) {
      return { score: 0.82, preview: 'Unified Diff' };
    }
    return null;
  },
  loadComponent: () => import('./view'),
};

export default textWorkbenchPlugin;
