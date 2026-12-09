import { describe, expect, it } from 'vitest';
import { TOOL_CATALOG_BASE } from '../catalog';
import { rankDetections } from '../detect';
import { buildPluginMap, getCatalog } from '../registry';
import type { ToolPlugin } from '../types';

describe('plugin registry & detection', () => {
  it('has 24 unique tool IDs in catalog', () => {
    const ids = TOOL_CATALOG_BASE.map((t) => t.id);
    expect(ids.length).toBe(24);
    expect(new Set(ids).size).toBe(24);
  });

  it('rejects duplicate tool IDs', () => {
    const fake: ToolPlugin = {
      id: 'json-format',
      defaultMode: 'sidepanel',
      loadComponent: async () => ({ default: () => null }),
    };
    expect(() =>
      buildPluginMap({
        '/src/tools/a/index.ts': { default: fake },
        '/src/tools/b/index.ts': { default: fake },
      }),
    ).toThrow(/Duplicate tool id/);
  });

  it('excludes soon tools from detection and ranks ready tools', () => {
    const map = new Map<ToolPlugin['id'], ToolPlugin>([
      [
        'json-format',
        {
          id: 'json-format',
          defaultMode: 'sidepanel',
          detect: () => ({ score: 0.7 }),
          loadComponent: async () => ({ default: () => null }),
        },
      ],
      [
        'datetime-calc',
        {
          id: 'datetime-calc',
          defaultMode: 'sidepanel',
          detect: () => ({ score: 0.95, preview: '2026-08-12' }),
          loadComponent: async () => ({ default: () => null }),
        },
      ],
    ]);
    const catalog = getCatalog(map);
    const ranked = rankDetections('1786543219876', catalog);
    expect(ranked.map((r) => r.toolId)).toEqual(['datetime-calc', 'json-format']);
  });
});
