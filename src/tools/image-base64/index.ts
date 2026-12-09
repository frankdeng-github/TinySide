import type { ToolPlugin } from '@/src/core/plugin/types';

const imageBase64Plugin: ToolPlugin = {
  id: 'image-base64',
  defaultMode: 'sidepanel',
  detect(input: string) {
    const t = input.trim();
    if (/^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]{16,}/.test(t)) {
      return { score: 0.96, preview: 'Image Base64' };
    }
    return null;
  },
  loadComponent: () => import('./view'),
};

export default imageBase64Plugin;
