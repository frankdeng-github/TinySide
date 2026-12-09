import { settingsSchema, type Settings } from '@/src/core/storage/settings';

export function exportSettingsJson(settings: Settings): string {
  return JSON.stringify(settings, null, 2);
}

export function importSettingsJson(raw: string):
  | { ok: true; settings: Settings }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw);
    const res = settingsSchema.safeParse(parsed);
    if (!res.success) {
      return { ok: false, error: res.error.issues[0]?.message ?? 'Invalid settings schema' };
    }
    return { ok: true, settings: res.data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
