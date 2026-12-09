import type { ToolPlugin } from '@/src/core/plugin/types';

const svgConverterPlugin: ToolPlugin = {
  id: 'svg-converter',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const t = input.trim();
    if (/^(?:<\?xml[^>]*>\s*)?<svg\b[\s\S]*<\/svg>$/i.test(t)) {
      return { score: 0.93, preview: 'SVG' };
    }
    return null;
  },
  loadComponent: () => import('./view'),
};

export default svgConverterPlugin;
