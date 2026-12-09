import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import it from './locales/it.json';
import en from './locales/en.json';

export type SupportedLang = 'it' | 'en';
export const SUPPORTED_LANGS: SupportedLang[] = ['it', 'en'];

const STORAGE_KEY = 'pt-lang';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { it: { translation: it }, en: { translation: en } },
    fallbackLng: 'it',
    supportedLngs: SUPPORTED_LANGS,
    detection: {
      // Check localStorage first (explicit user choice), then browser language
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: STORAGE_KEY,
      caches: ['localStorage'],
    },
    interpolation: { escapeValue: false },
  });

export function setLang(lang: SupportedLang) {
  localStorage.setItem(STORAGE_KEY, lang);
  i18n.changeLanguage(lang);
}

export function getLang(): SupportedLang {
  const stored = localStorage.getItem(STORAGE_KEY) as SupportedLang | null;
  if (stored && SUPPORTED_LANGS.includes(stored)) return stored;
  const browser = navigator.language.slice(0, 2);
  return browser === 'it' ? 'it' : 'en';
}

// Currency formatter — display only (G4 will add real USD pricing tiers)
export function formatCurrency(cents: number, lang: SupportedLang = 'it'): string {
  const currency = lang === 'en' ? 'USD' : 'EUR';
  const locale = lang === 'en' ? 'en-US' : 'it-IT';
  // For now, rate is 1:1 (G4 will introduce separate USD price tiers)
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export default i18n;
