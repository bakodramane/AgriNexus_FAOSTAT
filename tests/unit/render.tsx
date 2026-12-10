import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ViewStoreProvider } from '@/app/context';
import { createViewStore } from '@/app/store';
import { startUrlSync } from '@/app/url-sync';
import { createI18n, I18nProvider, type Lang } from '@/i18n';

/** Render inside a fresh i18n instance and view store so tests never share state. */
export function renderWithI18n(ui: ReactElement, lang: Lang = 'en') {
  const i18n = createI18n(lang);
  const store = createViewStore();
  return { i18n, store, ...render(<ViewStoreProvider store={store}><I18nProvider i18n={i18n}>{ui}</I18nProvider></ViewStoreProvider>) };
}

/** Render the app as main.tsx does: the store follows the given hash in jsdom's location. */
export function renderAtHash(ui: ReactElement, hash: string, lang: Lang = 'en') {
  window.history.replaceState(null, '', `/${hash}`);
  const store = createViewStore();
  const stop = startUrlSync(store);
  const i18n = createI18n(store.getState().view.lang ?? lang);
  const result = render(<ViewStoreProvider store={store}><I18nProvider i18n={i18n}>{ui}</I18nProvider></ViewStoreProvider>);
  return { i18n, store, stop, ...result };
}
