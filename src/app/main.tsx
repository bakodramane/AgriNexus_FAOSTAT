import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createI18n, I18nProvider, preferredLang } from '@/i18n';
import { App } from './App';
import './app.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('AgriNexus: #root element missing from index.html');
}

// The URL language parameter takes precedence from M1-05; until then use the browser preference.
const i18n = createI18n(preferredLang(navigator.languages));

createRoot(container).render(
  <StrictMode>
    <I18nProvider i18n={i18n}>
      <App />
    </I18nProvider>
  </StrictMode>,
);
