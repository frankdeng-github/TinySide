import { enDict, type Dict, type DictKey } from './dict.en';
import { zhCNDict } from './dict.zh-CN';
import type { LocaleMode } from './locale';

export { enDict, zhCNDict };
export type { Dict, DictKey };

const BILINGUAL_OVERRIDES: Partial<Record<DictKey, string>> = {
  appName: 'TinySide 小锦囊',
  appNameFull: 'TinySide 小锦囊',
  'settings.language.zh-CN': '中文',
  'settings.language.en': 'English',
  'settings.language.zh-en': 'English / 中文',
};

export function getDict(locale: 'zh-CN' | 'en'): Dict {
  return locale === 'zh-CN' ? zhCNDict : enDict;
}

export function translate(locale: LocaleMode, key: DictKey): string {
  if (locale === 'zh-CN') return zhCNDict[key];
  if (locale === 'en') return enDict[key];

  const override = BILINGUAL_OVERRIDES[key];
  if (override) return override;

  const zh = zhCNDict[key];
  const en = enDict[key];
  if (zh.trim().toLowerCase() === en.trim().toLowerCase()) {
    return zh;
  }
  return `${en} / ${zh}`;
}

export function getPair(key: DictKey): { zh: string; en: string } {
  return { zh: zhCNDict[key], en: enDict[key] };
}
