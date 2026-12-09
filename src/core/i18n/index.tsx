import React, { createContext, useContext } from 'react';
import { enDict, type Dict, type DictKey } from './dict.en';
import { zhCNDict } from './dict.zh-CN';

export type ResolvedLocale = 'zh-CN' | 'en';
export type LocaleSetting = 'auto' | ResolvedLocale;

export function resolveLocale(setting: LocaleSetting, navLang?: string): ResolvedLocale {
  if (setting === 'zh-CN' || setting === 'en') {
    return setting;
  }
  const lang = (navLang ?? (typeof navigator !== 'undefined' ? navigator.language : 'en')).toLowerCase();
  return lang.startsWith('zh') ? 'zh-CN' : 'en';
}

export function getDict(locale: ResolvedLocale): Dict {
  return locale === 'zh-CN' ? zhCNDict : enDict;
}

export function translate(locale: ResolvedLocale, key: DictKey): string {
  return getDict(locale)[key];
}

interface I18nContextValue {
  locale: ResolvedLocale;
  t: (key: DictKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  t: (key) => enDict[key],
});

export function I18nProvider({
  locale,
  children,
}: {
  locale: ResolvedLocale;
  children: React.ReactNode;
}) {
  const value: I18nContextValue = {
    locale,
    t: (key) => translate(locale, key),
  };
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT() {
  return useContext(I18nContext);
}

export type { DictKey, Dict };
