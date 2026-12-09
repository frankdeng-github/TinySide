import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

if (typeof globalThis.chrome === 'undefined') {
  const mem = new Map<string, unknown>();
  const area = {
    get: async (keys: string | string[]) => {
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of list) {
        if (mem.has(k)) out[k] = mem.get(k);
      }
      return out;
    },
    set: async (items: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(items)) mem.set(k, v);
    },
    remove: async (keys: string | string[]) => {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) mem.delete(k);
    },
  };
  (globalThis as unknown as { chrome: unknown }).chrome = {
    runtime: { id: 'test-ext-id' },
    storage: {
      sync: area,
      local: area,
      session: area,
      onChanged: { addListener: () => {}, removeListener: () => {} },
    },
  };
  (globalThis as unknown as { browser: unknown }).browser = (
    globalThis as unknown as { chrome: unknown }
  ).chrome;
}
