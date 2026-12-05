/**
 * Language registry. To add a language: add an entry here and a locale file in
 * src/i18n/locales, then register it in src/i18n/locales/index.ts. No page changes needed.
 */
export interface LanguageDef {
  code: string;
  label: string; // shown in the switcher, in its own language
  dir: 'ltr' | 'rtl';
  numberLocale: string;
}

export const LANGUAGES: LanguageDef[] = [
  { code: 'en', label: 'English', dir: 'ltr', numberLocale: 'en-US' },
  { code: 'ar', label: 'العربية', dir: 'rtl', numberLocale: 'ar-EG' },
];

export const DEFAULT_LANGUAGE = 'en';
