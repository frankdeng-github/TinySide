import { getReadyCatalog } from './registry';
import type { Detection, ToolCatalogItem, ToolId } from './types';

export interface RankedDetection extends Detection {
  toolId: ToolId;
}

export function rankDetections(
  input: string,
  catalog: ToolCatalogItem[] = getReadyCatalog(),
): RankedDetection[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  const results: RankedDetection[] = [];

  for (const item of catalog) {
    if (item.status !== 'ready' || !item.plugin?.detect) continue;
    const start = performance.now();
    try {
      const detection = item.plugin.detect(input);
      const elapsed = performance.now() - start;
      if (elapsed > 5) {
        console.warn(`[detect] ${item.id} took ${elapsed.toFixed(1)}ms (>5ms budget)`);
      }
      if (detection && detection.score > 0) {
        results.push({
          toolId: item.id,
          score: Math.min(1, Math.max(0, detection.score)),
          preview: detection.preview,
        });
      }
    } catch {
      // Never let a single detector break the command palette
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
