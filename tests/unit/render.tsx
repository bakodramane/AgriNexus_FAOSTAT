import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createI18n, I18nProvider, type Lang } from '@/i18n';

/** Render inside a fresh i18n instance so tests never share language state. */
export function renderWithI18n(ui: ReactElement, lang: Lang = 'en') {
  const i18n = createI18n(lang);
  return { i18n, ...render(<I18nProvider i18n={i18n}>{ui}</I18nProvider>) };
}
