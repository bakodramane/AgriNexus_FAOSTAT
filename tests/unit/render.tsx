import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ViewStoreProvider } from '@/app/context';
import { createViewStore } from '@/app/store';
import { startUrlSync } from '@/app/url-sync';
import { DataClient, DataProvider, type Fetcher } from '@/data';
import { createI18n, I18nProvider, type Lang } from '@/i18n';

/** No release published: every data request answers 404. */
export const noData: Fetcher = () => Promise.resolve(new Response('not found', { status: 404 }));

function wrap(ui: ReactElement, store: ReturnType<typeof createViewStore>, i18n: ReturnType<typeof createI18n>, data: DataClient) {
  return (
    <ViewStoreProvider store={store}>
      <I18nProvider i18n={i18n}>
        <DataProvider client={data}>{ui}</DataProvider>
      </I18nProvider>
    </ViewStoreProvider>
  );
}

/** Render inside a fresh i18n instance, view store, and data client so tests never share state. */
export function renderWithI18n(ui: ReactElement, lang: Lang = 'en', fetcher: Fetcher = noData) {
  const i18n = createI18n(lang);
  const store = createViewStore();
  const data = new DataClient('/data/', { fetcher });
  return { i18n, store, data, ...render(wrap(ui, store, i18n, data)) };
}

/** Render the app as main.tsx does: the store follows the given hash in jsdom's location. */
export function renderAtHash(ui: ReactElement, hash: string, lang: Lang = 'en', fetcher: Fetcher = noData) {
  window.history.replaceState(null, '', `/${hash}`);
  const store = createViewStore();
  const stop = startUrlSync(store);
  const i18n = createI18n(store.getState().view.lang ?? lang);
  const data = new DataClient('/data/', { fetcher });
  const result = render(wrap(ui, store, i18n, data));
  return { i18n, store, data, stop, ...result };
}
