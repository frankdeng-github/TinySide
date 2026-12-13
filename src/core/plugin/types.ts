import type { ComponentType } from 'react';

export type ToolCategory = 'dev' | 'encode' | 'time' | 'page' | 'media' | 'data' | 'ai';

export type ToolId =
  | 'json-format'
  | 'json-diff'
  | 'en-decode'
  | 'datetime-calc'
  | 'regexp-tester'
  | 'api-client'
  | 'code-formatter'
  | 'radix-color'
  | 'page-capture'
  | 'color-picker'
  | 'page-ruler'
  | 'qrcode-barcode'
  | 'image-base64'
  | 'svg-converter'
  | 'perf-monitor'
  | 'page-monkey'
  | 'sheet-converter'
  | 'data-mock'
  | 'id-password'
  | 'crontab'
  | 'markdown-notes'
  | 'visual-studio'
  | 'ai-assistant'
  | 'tool-manager'
  | 'image-studio'
  | 'text-workbench'
  | 'pdf-toolkit';

export type ToolMode = 'sidepanel' | 'workspace';

export interface ToolStatus {
  kind: 'idle' | 'valid' | 'error' | 'info';
  label: string;
  meta?: string[];
  badge?: string;
}

export interface ToolViewProps {
  mode: ToolMode;
  initialInput?: string;
  onStatus: (status: ToolStatus) => void;
  onInputChange?: (input: string) => void;
}

export interface Detection {
  /** Confidence score between 0 and 1 */
  score: number;
  /** Optional short preview shown in Command Palette */
  preview?: string;
}

export interface ToolPlugin {
  id: ToolId;
  defaultMode: ToolMode;
  detect?: (input: string) => Detection | null;
  loadComponent: () => Promise<{ default: ComponentType<ToolViewProps> }>;
}

export interface ToolCatalogItem {
  id: ToolId;
  category: ToolCategory;
  wave: 1 | 2 | 3 | 4 | 5;
  defaultMode: ToolMode;
  icon: string;
  status: 'ready' | 'soon';
  plugin?: ToolPlugin;
}
