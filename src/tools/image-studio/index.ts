import type { ToolPlugin } from '@/src/core/plugin/types';

const imageStudioPlugin: ToolPlugin = {
  id: 'image-studio',
  defaultMode: 'workspace',
  detect(input: string) {
    const t = input.trim();
    if (/^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]{16,}/.test(t)) {
      return { score: 0.55, preview: 'Compress / Convert' };
    }
    return null;
  },
  loadComponent: () => import('./view'),
};

export default imageStudioPlugin;
