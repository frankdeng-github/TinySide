import React, { createContext, useContext } from 'react';
import { enDict, type Dict, type DictKey } from './dict.en';
import { zhCNDict } from './dict.zh-CN';
import {
  cycleLocale,
  primaryLang,
  resolveLocale,
  type LocaleMode,
  type LocaleSetting,
} from './locale';

export type ResolvedLocale = LocaleMode;
export type { LocaleMode, LocaleSetting };
export { cycleLocale, enDict, primaryLang, resolveLocale, zhCNDict };

const BILINGUAL_OVERRIDES: Partial<Record<DictKey, string>> = {
  appName: '小锦囊 TinySide',
  appNameFull: '小锦囊 TinySide',
  'settings.language.zh-CN': '中文',
  'settings.language.en': 'English',
  'settings.language.zh-en': '中英双语',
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
  return `${zh} / ${en}`;
}

export function getPair(key: DictKey): { zh: string; en: string } {
  return { zh: zhCNDict[key], en: enDict[key] };
}

interface I18nContextValue {
  locale: LocaleMode;
  t: (key: DictKey) => string;
  pair: (key: DictKey) => { zh: string; en: string };
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  t: (key) => enDict[key],
  pair: (key) => getPair(key),
});

export function I18nProvider({
  locale,
  children,
}: {
  locale: LocaleMode;
  children: React.ReactNode;
}) {
  const value: I18nContextValue = {
    locale,
    t: (key) => translate(locale, key),
    pair: (key) => getPair(key),
  };
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT() {
  return useContext(I18nContext);
}

export type { DictKey, Dict };
