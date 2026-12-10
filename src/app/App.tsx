// Application shell. Routing and URL state (including the language parameter) arrive in M1-05;
// until a release loads, the page states plainly that no data is loaded (R-GOAL-03).
import { useEffect } from 'react';
import { DEVELOPER_NAME, LANGS, useLang } from '@/i18n';

const FAOSTAT_URL = { en: 'https://www.fao.org/faostat/en/', fr: 'https://www.fao.org/faostat/fr/' } as const;

export function App() {
  const { t, lang, setLang, fixedT } = useLang();

  useEffect(() => {
    document.title = `${t('app.name')} — ${t('app.subtitle')}`;
  }, [t, lang]);

  return (
    <div className="shell">
      <header className="shell__header">
        <div className="shell__bar">
          <h1>{t('app.name')}</h1>
          <div role="group" aria-label={t('language.label')} className="shell__lang">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                aria-pressed={l === lang}
                onClick={() => setLang(l)}
                data-testid={`lang-${l}`}
              >
                {t(`language.names.${l}`)}
              </button>
            ))}
          </div>
        </div>
        <p className="shell__subtitle">{t('app.subtitle')}</p>
      </header>

      <main className="shell__main" id="main">
        <p role="status">{t('shell.noRelease')}</p>
        <p>
          {t('shell.officialPrefix')}{' '}
          <a href={FAOSTAT_URL[lang]} rel="noopener noreferrer">
            {t('shell.officialLinkLabel')}
          </a>
          {t('shell.officialSuffix')}
        </p>
      </main>

      <footer className="shell__footer">
        {/* Always bilingual (R-BRAND-02), whatever the interface language. */}
        {LANGS.map((l) => (
          <p key={l} lang={l} data-testid={`disclaimer-${l}`}>
            {fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })}
          </p>
        ))}
      </footer>
    </div>
  );
}
