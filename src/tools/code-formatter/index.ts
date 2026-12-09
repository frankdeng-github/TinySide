import type { ToolPlugin } from '@/src/core/plugin/types';

const codeFormatterPlugin: ToolPlugin = {
  id: 'code-formatter',
  defaultMode: 'workspace',
  detect(input: string) {
    const t = input.trim();
    if (!t || t.length > 50_000) return null;

    if (/^(?:SELECT|INSERT|UPDATE|DELETE|CREATE\s+TABLE|ALTER\s+TABLE)\b/i.test(t)) {
      return { score: 0.72, preview: 'SQL' };
    }
    if (/^(?:<!DOCTYPE\s+html|<html|<\?xml)/i.test(t)) {
      return { score: 0.72, preview: 'HTML / XML' };
    }
    return null;
  },
  loadComponent: () => import('./view'),
};

export default codeFormatterPlugin;
