import { TOOL_CATALOG_BASE, TOOL_IDS } from './catalog';
import type { ToolCatalogItem, ToolId, ToolPlugin } from './types';

const discoveredModules = import.meta.glob<{ default?: ToolPlugin }>('/src/tools/*/index.ts', {
  eager: true,
});

export function buildPluginMap(
  modules: Record<string, { default?: ToolPlugin }>,
): Map<ToolId, ToolPlugin> {
  const map = new Map<ToolId, ToolPlugin>();
  for (const [filePath, mod] of Object.entries(modules)) {
    const plugin = mod?.default;
    if (!plugin) continue;
    if (!TOOL_IDS.has(plugin.id)) {
      throw new Error(`Unknown tool id "${plugin.id}" in ${filePath}`);
    }
    if (map.has(plugin.id)) {
      throw new Error(`Duplicate tool id "${plugin.id}" in ${filePath}`);
    }
    map.set(plugin.id, plugin);
  }
  return map;
}

const pluginMap = buildPluginMap(discoveredModules);

export function getPlugin(id: ToolId): ToolPlugin | undefined {
  return pluginMap.get(id);
}

export function getCatalog(customMap: Map<ToolId, ToolPlugin> = pluginMap): ToolCatalogItem[] {
  return TOOL_CATALOG_BASE.map((base) => {
    const plugin = customMap.get(base.id);
    return {
      ...base,
      status: plugin ? 'ready' : 'soon',
      plugin,
    };
  });
}

export function getReadyCatalog(
  customMap: Map<ToolId, ToolPlugin> = pluginMap,
): ToolCatalogItem[] {
  return getCatalog(customMap).filter((item) => item.status === 'ready');
}

export function isToolReady(id: string, customMap: Map<ToolId, ToolPlugin> = pluginMap): id is ToolId {
  return customMap.has(id as ToolId);
}
