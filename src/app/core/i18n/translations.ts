import { LanguageCode, LanguageOption, TranslationMap } from './translations.types';
import { COMMON_TRANSLATIONS } from './common.translations';
import { PUBLIC_TRANSLATIONS } from './public.translations';
import { AUTH_TRANSLATIONS } from './auth.translations';
import { DASHBOARD_TRANSLATIONS } from './dashboard.translations';
import { MANAGEMENT_TRANSLATIONS } from './management.translations';
import { RUNTIME_TRANSLATIONS } from './runtime.translations';
import { DATA_TRANSLATIONS } from './data.translations';

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'mr', label: 'Marati' }
];

const dictionaries = [
  COMMON_TRANSLATIONS,
  PUBLIC_TRANSLATIONS,
  AUTH_TRANSLATIONS,
  DASHBOARD_TRANSLATIONS,
  MANAGEMENT_TRANSLATIONS,
  RUNTIME_TRANSLATIONS,
  DATA_TRANSLATIONS
];

export const TRANSLATIONS: Record<LanguageCode, TranslationMap> = {
  en: {},
  hi: Object.assign({}, ...dictionaries.map((dictionary) => dictionary.hi)),
  mr: Object.assign({}, ...dictionaries.map((dictionary) => dictionary.mr))
};
