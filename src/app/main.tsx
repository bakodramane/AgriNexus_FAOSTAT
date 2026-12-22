import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DataClient, DataProvider, dataBaseUrl } from '@/data';
import { createI18n, I18nProvider, preferredLang } from '@/i18n';
import { App } from './App';
import { ViewStoreProvider } from './context';
import { createViewStore } from './store';
import { startUrlSync } from './url-sync';
import '../ui/tokens.css';
import '../ui/ui.css'; // shared components and the Share button: styled on every route, not only with the charts
import './app.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('AgriNexus: #root element missing from index.html');
}

const store = createViewStore();
const data = new DataClient(dataBaseUrl(import.meta.env.BASE_URL));
void data.start(); // before the first render, so the release pointer is on its way meanwhile
startUrlSync(store);
// The language in the link wins; otherwise the browser preference.
const i18n = createI18n(store.getState().view.lang ?? preferredLang(navigator.languages));

createRoot(container).render(
  <StrictMode>
    <ViewStoreProvider store={store}>
      <I18nProvider i18n={i18n}>
        <DataProvider client={data}>
          <App />
        </DataProvider>
      </I18nProvider>
    </ViewStoreProvider>
  </StrictMode>,
);
