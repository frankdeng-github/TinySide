import { describe, expect, it } from 'vitest';
import { enDict } from '../dict.en';
import { zhCNDict } from '../dict.zh-CN';
import { resolveLocale } from '../index';

describe('i18n dictionaries', () => {
  it('has identical keys in en and zh-CN', () => {
    expect(Object.keys(zhCNDict).sort()).toEqual(Object.keys(enDict).sort());
  });

  it('resolves locale from setting or navigator language', () => {
    expect(resolveLocale('zh-CN', 'en-US')).toBe('zh-CN');
    expect(resolveLocale('en', 'zh-CN')).toBe('en');
    expect(resolveLocale('auto', 'zh-TW')).toBe('zh-CN');
    expect(resolveLocale('auto', 'en-US')).toBe('en');
  });
});
