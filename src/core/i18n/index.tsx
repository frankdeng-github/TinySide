import React, { createContext, useContext } from 'react';
import {
  cycleLocale,
  primaryLang,
  resolveLocale,
  type LocaleMode,
  type LocaleSetting,
} from './locale';
import {
  enDict,
  getDict,
  getPair,
  translate,
  zhCNDict,
  type Dict,
  type DictKey,
} from './translate';

export type ResolvedLocale = LocaleMode;
export type { LocaleMode, LocaleSetting, DictKey, Dict };
export { cycleLocale, enDict, getDict, getPair, primaryLang, resolveLocale, translate, zhCNDict };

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
