export type LocaleMode = 'zh-CN' | 'en' | 'zh-en';
export type LocaleSetting = 'auto' | LocaleMode;

export function resolveLocale(setting: LocaleSetting, navLang?: string): LocaleMode {
  if (setting === 'zh-CN' || setting === 'en' || setting === 'zh-en') {
    return setting;
  }
  const lang = (
    navLang ?? (typeof navigator !== 'undefined' ? navigator.language : 'en')
  ).toLowerCase();
  return lang.startsWith('zh') ? 'zh-CN' : 'en';
}

export function primaryLang(locale: LocaleMode): 'zh-CN' | 'en' {
  return locale === 'zh-CN' ? 'zh-CN' : 'en';
}

export function cycleLocale(locale: LocaleMode): LocaleMode {
  if (locale === 'zh-CN') return 'en';
  if (locale === 'en') return 'zh-en';
  return 'zh-CN';
}

export async function readStoredLocaleSafe(): Promise<LocaleMode> {
  try {
    const res = await chrome.storage?.sync?.get?.('settings');
    const raw = (res as { settings?: { locale?: unknown } } | undefined)?.settings?.locale;
    if (raw === 'zh-CN' || raw === 'en' || raw === 'zh-en' || raw === 'auto') {
      return resolveLocale(raw);
    }
  } catch {
    // Fallback to navigator language when storage is unavailable
  }
  return resolveLocale('auto');
}
