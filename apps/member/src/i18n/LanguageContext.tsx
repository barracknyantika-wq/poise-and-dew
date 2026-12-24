import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { en, type TranslationDict, type TranslationKey } from './en';
import { SUPPORTED_LANGUAGES, type LanguageCode, type LanguageMeta } from './types';

const DICTIONARIES: Record<LanguageCode, TranslationDict> = { en };

export interface LanguageContextValue {
  language: LanguageCode;
  languageMeta: LanguageMeta;
  locale: string;
  dir: 'ltr' | 'rtl';
  languages: LanguageMeta[];
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const language: LanguageCode = 'en';
  const languageMeta = SUPPORTED_LANGUAGES[0]!;

  const t = useCallback((key: TranslationKey, vars?: Record<string, string | number>): string => {
    let template = DICTIONARIES[language][key] ?? String(key);
    if (vars) {
      for (const [varName, value] of Object.entries(vars)) {
        template = template.replace(new RegExp(`\\{${varName}\\}`, 'g'), String(value));
      }
    }
    return template;
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      languageMeta,
      locale: languageMeta.locale,
      dir: languageMeta.dir,
      languages: SUPPORTED_LANGUAGES,
      t,
    }),
    [languageMeta, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
