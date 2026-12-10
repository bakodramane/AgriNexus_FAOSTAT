import { type ReactNode, useEffect } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import type { i18n } from 'i18next';
import { isLang, type Lang, LOCALE_TAGS, DEFAULT_LANG } from './locales';

/** Provides translations and keeps <html lang> in step with the interface language. */
export function I18nProvider({ i18n: instance, children }: { i18n: i18n; children: ReactNode }) {
  useEffect(() => {
    const sync = (lng: string) => {
      document.documentElement.lang = isLang(lng) ? lng : DEFAULT_LANG;
    };
    sync(instance.language);
    instance.on('languageChanged', sync);
    return () => instance.off('languageChanged', sync);
  }, [instance]);
  return <I18nextProvider i18n={instance}>{children}</I18nextProvider>;
}

/** Current language, typed translator, and a language setter. */
export function useLang() {
  const { t, i18n: instance } = useTranslation();
  const lang: Lang = isLang(instance.language) ? instance.language : DEFAULT_LANG;
  return {
    t,
    lang,
    locale: LOCALE_TAGS[lang],
    setLang: (next: Lang) => void instance.changeLanguage(next),
    /** Translator pinned to one language, for content that is always bilingual (the disclaimer). */
    fixedT: (l: Lang) => instance.getFixedT(l),
  };
}
