// i18next set-up with bundled, typed dictionaries (no network loading). Missing French keys fall
// back to English, never to raw keys; tests/unit/i18n makes a missing key a failure first.
import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LANG, type Lang, LANGS } from './locales';
import { en, fr } from './messages';

export const NAMESPACE = 'translation';

/** A fresh, synchronously initialised instance (one per app, or per test). */
export function createI18n(lang: Lang = DEFAULT_LANG): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    resources: { en: { [NAMESPACE]: en }, fr: { [NAMESPACE]: fr } },
    lng: lang,
    supportedLngs: [...LANGS],
    fallbackLng: DEFAULT_LANG,
    defaultNS: NAMESPACE,
    initAsync: false,
    returnNull: false,
    // React escapes rendered text; strings are never injected as HTML.
    interpolation: { escapeValue: false },
  });
  return instance;
}
