import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings } from '../settings';

describe('settings schema', () => {
  it('returns defaults for empty input', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back to defaults on corrupted input', () => {
    expect(parseSettings({ theme: 'neon-purple', iconAction: 123 })).toEqual(DEFAULT_SETTINGS);
  });

  it('preserves valid partial overrides including zh-en', () => {
    const parsed = parseSettings({ theme: 'dark', locale: 'zh-CN', iconAction: 'sidepanel' });
    expect(parsed.theme).toBe('dark');
    expect(parsed.locale).toBe('zh-CN');
    expect(parsed.iconAction).toBe('sidepanel');
    expect(parseSettings({ locale: 'zh-en' }).locale).toBe('zh-en');
  });
});
