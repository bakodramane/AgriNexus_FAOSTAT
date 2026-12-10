import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createI18n, I18nProvider, preferredLang } from '@/i18n';
import { App } from './App';
import { ViewStoreProvider } from './context';
import { createViewStore } from './store';
import { startUrlSync } from './url-sync';
import './app.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('AgriNexus: #root element missing from index.html');
}

const store = createViewStore();
startUrlSync(store);
// The language in the link wins; otherwise the browser preference.
const i18n = createI18n(store.getState().view.lang ?? preferredLang(navigator.languages));

createRoot(container).render(
  <StrictMode>
    <ViewStoreProvider store={store}>
      <I18nProvider i18n={i18n}>
        <App />
      </I18nProvider>
    </ViewStoreProvider>
  </StrictMode>,
);
