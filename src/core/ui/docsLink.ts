import type { ResolvedLocale } from '../i18n';

export const DOCS_BASE_URL = 'https://frankdeng-github.github.io/TinySide/';

/**
 * Returns the GitHub Pages illustrated documentation URL.
 * Defaults to English ('en') and matches zh-CN when the user explicitly selects Chinese UI.
 */
export function getDocsUrl(locale: ResolvedLocale): string {
  if (locale === 'zh-CN') {
    return `${DOCS_BASE_URL}?lang=zh-CN`;
  }
  return DOCS_BASE_URL;
}

export function openDocsGuide(locale: ResolvedLocale): void {
  const url = getDocsUrl(locale);
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    void chrome.tabs.create({ url });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
