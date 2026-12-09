import type { ToolPlugin } from '@/src/core/plugin/types';

const qrcodeBarcodePlugin: ToolPlugin = {
  id: 'qrcode-barcode',
  defaultMode: 'sidepanel',
  detect: () => null,
  loadComponent: () => import('./view'),
};

export default qrcodeBarcodePlugin;
