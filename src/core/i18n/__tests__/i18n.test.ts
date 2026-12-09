import { describe, expect, it } from 'vitest';
import { enDict } from '../dict.en';
import { zhCNDict } from '../dict.zh-CN';
import { cycleLocale, primaryLang, resolveLocale, translate } from '../index';

describe('i18n dictionaries & 3-mode locale', () => {
  it('has identical keys in en and zh-CN', () => {
    expect(Object.keys(zhCNDict).sort()).toEqual(Object.keys(enDict).sort());
  });

  it('resolves locale from setting or navigator language', () => {
    expect(resolveLocale('zh-CN', 'en-US')).toBe('zh-CN');
    expect(resolveLocale('en', 'zh-CN')).toBe('en');
    expect(resolveLocale('zh-en', 'en-US')).toBe('zh-en');
    expect(resolveLocale('auto', 'zh-TW')).toBe('zh-CN');
    expect(resolveLocale('auto', 'en-US')).toBe('en');
  });

  it('formats zh-en bilingual strings with deduplication and overrides', () => {
    expect(translate('zh-CN', 'json.action.format')).toBe('格式化');
    expect(translate('en', 'json.action.format')).toBe('Format');
    expect(translate('zh-en', 'json.action.format')).toBe('Format / 格式化');

    // Identical strings should not double-concatenate
    expect(translate('zh-en', 'cat.ai')).toBe('AI');
    expect(translate('zh-en', 'api.tab.http')).toBe('HTTP');

    // Special overrides
    expect(translate('zh-en', 'appNameFull')).toBe('TinySide 小锦囊');
    expect(translate('zh-en', 'settings.language.zh-en')).toBe('English / 中文');
  });

  it('cycles through zh-CN -> en -> zh-en and resolves primaryLang', () => {
    expect(cycleLocale('zh-CN')).toBe('en');
    expect(cycleLocale('en')).toBe('zh-en');
    expect(cycleLocale('zh-en')).toBe('zh-CN');

    expect(primaryLang('zh-CN')).toBe('zh-CN');
    expect(primaryLang('zh-en')).toBe('en');
    expect(primaryLang('en')).toBe('en');
  });
});
