import type { ToolCatalogItem, ToolCategory, ToolId } from './types';

export interface CategoryMeta {
  id: ToolCategory;
  dotColor: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'dev', dotColor: '#4F6D8F' },
  { id: 'encode', dotColor: '#7A5C8E' },
  { id: 'time', dotColor: '#8A6A3B' },
  { id: 'page', dotColor: '#3F7A5C' },
  { id: 'media', dotColor: '#9A5B4F' },
  { id: 'data', dotColor: '#5B6B7A' },
  { id: 'ai', dotColor: '#6B5FA8' },
];

export const CATEGORY_DOT_MAP: Record<ToolCategory, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.dotColor]),
) as Record<ToolCategory, string>;

export const TOOL_CATALOG_BASE: Omit<ToolCatalogItem, 'status' | 'plugin'>[] = [
  // Wave 1 (8)
  { id: 'json-format', category: 'dev', wave: 1, defaultMode: 'sidepanel', icon: 'Braces' },
  { id: 'json-diff', category: 'dev', wave: 1, defaultMode: 'workspace', icon: 'GitCompare' },
  { id: 'en-decode', category: 'encode', wave: 1, defaultMode: 'sidepanel', icon: 'ArrowLeftRight' },
  { id: 'datetime-calc', category: 'time', wave: 1, defaultMode: 'sidepanel', icon: 'Clock' },
  { id: 'regexp-tester', category: 'dev', wave: 1, defaultMode: 'sidepanel', icon: 'Regex' },
  { id: 'api-client', category: 'dev', wave: 1, defaultMode: 'workspace', icon: 'Send' },
  { id: 'code-formatter', category: 'dev', wave: 1, defaultMode: 'workspace', icon: 'Code2' },
  { id: 'radix-color', category: 'encode', wave: 1, defaultMode: 'sidepanel', icon: 'Palette' },

  // Wave 2 (7)
  { id: 'page-capture', category: 'page', wave: 2, defaultMode: 'workspace', icon: 'Camera' },
  { id: 'color-picker', category: 'page', wave: 2, defaultMode: 'sidepanel', icon: 'Pipette' },
  { id: 'page-ruler', category: 'page', wave: 2, defaultMode: 'sidepanel', icon: 'Ruler' },
  { id: 'qrcode-barcode', category: 'media', wave: 2, defaultMode: 'sidepanel', icon: 'QrCode' },
  { id: 'image-base64', category: 'media', wave: 2, defaultMode: 'sidepanel', icon: 'Image' },
  { id: 'svg-converter', category: 'media', wave: 2, defaultMode: 'sidepanel', icon: 'FileImage' },
  { id: 'perf-monitor', category: 'page', wave: 2, defaultMode: 'sidepanel', icon: 'Activity' },

  // Wave 3 (7)
  { id: 'page-monkey', category: 'page', wave: 3, defaultMode: 'workspace', icon: 'Terminal' },
  { id: 'sheet-converter', category: 'data', wave: 3, defaultMode: 'workspace', icon: 'Table' },
  { id: 'data-mock', category: 'data', wave: 3, defaultMode: 'sidepanel', icon: 'Database' },
  { id: 'id-password', category: 'encode', wave: 3, defaultMode: 'sidepanel', icon: 'KeyRound' },
  { id: 'crontab', category: 'time', wave: 3, defaultMode: 'sidepanel', icon: 'CalendarClock' },
  { id: 'markdown-notes', category: 'data', wave: 3, defaultMode: 'workspace', icon: 'FileText' },
  { id: 'visual-studio', category: 'media', wave: 3, defaultMode: 'workspace', icon: 'BarChart3' },

  // Wave 4 (2)
  { id: 'ai-assistant', category: 'ai', wave: 4, defaultMode: 'sidepanel', icon: 'Sparkles' },
  { id: 'tool-manager', category: 'dev', wave: 4, defaultMode: 'workspace', icon: 'SlidersHorizontal' },

  // Wave 5 (3)
  { id: 'image-studio', category: 'media', wave: 5, defaultMode: 'workspace', icon: 'ImageDown' },
  { id: 'text-workbench', category: 'data', wave: 5, defaultMode: 'workspace', icon: 'FileDiff' },
  { id: 'pdf-toolkit', category: 'data', wave: 5, defaultMode: 'workspace', icon: 'FileStack' },
];

export const TOOL_IDS = new Set<ToolId>(TOOL_CATALOG_BASE.map((t) => t.id));
