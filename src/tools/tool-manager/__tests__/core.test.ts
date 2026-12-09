import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/src/core/storage/settings';
import { exportSettingsJson, importSettingsJson } from '../core';

describe('tool-manager core', () => {
  it('round-trips settings JSON via Zod', () => {
    const json = exportSettingsJson({ ...DEFAULT_SETTINGS, theme: 'dark' });
    const res = importSettingsJson(json);
    expect(res.ok && res.settings.theme).toBe('dark');
  });

  it('rejects malformed JSON or invalid schema', () => {
    expect(importSettingsJson('{bad').ok).toBe(false);
    expect(importSettingsJson('{"theme":"neon"}').ok).toBe(false);
  });
});
