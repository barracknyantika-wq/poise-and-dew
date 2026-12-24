// English only at launch. To add a language later: add its code here, a meta row
// below, and a dictionary in LanguageContext (DICTIONARIES).
export type LanguageCode = 'en';

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  locale: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', locale: 'en-KE', dir: 'ltr' },
];
