import { storage } from 'wxt/utils/storage';
import { z } from 'zod';

export const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  locale: z.enum(['auto', 'zh-CN', 'en']).default('auto'),
  iconAction: z.enum(['popup', 'sidepanel']).default('popup'),
  favorites: z.array(z.string()).default(['json-format', 'datetime-calc']),
  lastToolId: z.string().default('json-format'),
  jsonAutoView: z
    .object({
      enabled: z.boolean().default(false),
      origins: z.array(z.string()).default([]),
    })
    .default({ enabled: false, origins: [] }),
  datetime: z
    .object({
      timezone: z.string().default('auto'),
      pinnedTimezones: z
        .array(z.string())
        .default(['UTC', 'Asia/Shanghai', 'America/New_York', 'Europe/London', 'Asia/Tokyo']),
      defaultUnit: z.enum(['s', 'ms']).default('ms'),
    })
    .default({
      timezone: 'auto',
      pinnedTimezones: ['UTC', 'Asia/Shanghai', 'America/New_York', 'Europe/London', 'Asia/Tokyo'],
      defaultUnit: 'ms',
    }),
});

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({});

export function parseSettings(raw: unknown): Settings {
  const result = settingsSchema.safeParse(raw ?? {});
  if (result.success) {
    return result.data;
  }
  return DEFAULT_SETTINGS;
}

export const settingsStorage = storage.defineItem<Settings>('sync:settings', {
  fallback: DEFAULT_SETTINGS,
  version: 1,
  migrations: {
    1: (oldValue: unknown) => parseSettings(oldValue),
  },
});

export interface PendingToolPayload {
  toolId: string;
  handoffToken?: string;
  ts: number;
}

export const pendingToolStorage = storage.defineItem<PendingToolPayload | null>(
  'session:pendingTool',
  {
    fallback: null,
  },
);
