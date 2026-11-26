export type LanguageCode = 'en' | 'hi' | 'mr';

export type TranslationMap = Record<string, string>;

export interface LanguageDictionary {
  hi: TranslationMap;
  mr: TranslationMap;
}

export interface LanguageOption {
  code: LanguageCode;
  label: string;
}
