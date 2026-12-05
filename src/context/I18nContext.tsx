import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_LANGUAGE, LANGUAGES } from '../config/languages';
import { dictionaries } from '../i18n/locales';
import { formatMoney, formatNumber, loc } from '../utils/format';
import { formatDate, formatDateTime } from '../utils/date';

const STORAGE_KEY = 've_lang';

interface I18nValue {
  lang: string;
  dir: 'ltr' | 'rtl';
  languages: typeof LANGUAGES;
  setLang: (code: string) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  /** Localized column helper: l(destination, 'name') reads name_en / name_ar / name_xx */
  l: (row: object | null | undefined, field: string) => string;
  money: (n: number, currency?: string) => string;
  num: (n: number) => string;
  date: (iso: string, opts?: Intl.DateTimeFormatOptions) => string;
  dateTime: (iso: string) => string;
}

const Ctx = createContext<I18nValue | null>(null);

function initialLang(): string {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
  return DEFAULT_LANGUAGE;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState(initialLang);
  const def = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  useEffect(() => {
    document.documentElement.lang = def.code;
    document.documentElement.dir = def.dir;
  }, [def]);

  const setLang = useCallback((code: string) => {
    localStorage.setItem(STORAGE_KEY, code);
    setLangState(code);
  }, []);

  const value = useMemo<I18nValue>(() => {
    const dict = dictionaries[lang] ?? {};
    const fallback = dictionaries[DEFAULT_LANGUAGE] ?? {};
    return {
      lang, dir: def.dir, languages: LANGUAGES, setLang,
      t: (key, params) => {
        let s = dict[key] ?? fallback[key] ?? key;
        if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
        return s;
      },
      l: (row, field) => loc(row, field, lang),
      money: (n, currency = 'EGP') => formatMoney(n, currency, def.numberLocale),
      num: (n) => formatNumber(n, def.numberLocale),
      date: (iso, opts) => formatDate(iso, def.numberLocale, opts),
      dateTime: (iso) => formatDateTime(iso, def.numberLocale),
    };
  }, [lang, def, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18nValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n outside I18nProvider');
  return v;
}
