// Application shell (R-UX-01, ADR 0003): persistent module navigation, hash routes, language switch,
// a notice for ignored link settings (R-UX-04), and the bilingual disclaimer (R-BRAND-02).
// Modules render plainly as "not built yet" until their milestone lands (R-GOAL-03).
import { useEffect, useRef } from 'react';
import { MODULES, serialiseHash, type UrlIssue } from '@/core';
import { DEVELOPER_NAME, LANGS, useLang } from '@/i18n';
import { useView } from './context';

const FAOSTAT_URL = { en: 'https://www.fao.org/faostat/en/', fr: 'https://www.fao.org/faostat/fr/' } as const;

export function App() {
  const { t, lang, setLang, fixedT } = useLang();
  const view = useView((s) => s.view);
  const update = useView((s) => s.update);
  const issues = useView((s) => s.issues);
  const dismissIssues = useView((s) => s.dismissIssues);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousModule = useRef(view.module);

  // The URL language wins over the browser preference.
  useEffect(() => {
    if (view.lang && view.lang !== lang) setLang(view.lang);
  }, [view.lang, lang, setLang]);

  useEffect(() => {
    document.title = `${t(`modules.${view.module}`)} · ${t('app.name')} — ${t('app.subtitle')}`;
  }, [t, lang, view.module]);

  // Move focus to the new page heading after navigation (not on first load).
  useEffect(() => {
    if (previousModule.current !== view.module) heading.current?.focus();
    previousModule.current = view.module;
  }, [view.module]);

  return (
    <div className="shell">
      <a className="shell__skip" href="#main" onClick={(e) => {
        e.preventDefault();
        heading.current?.focus();
      }}>
        {t('shell.skipToMain')}
      </a>
      <header className="shell__header">
        <div className="shell__bar">
          <p className="shell__brand">{t('app.name')}</p>
          <div role="group" aria-label={t('language.label')} className="shell__lang">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                lang={l}
                aria-pressed={l === lang}
                onClick={() => {
                  setLang(l);
                  update({ lang: l }, 'replace');
                }}
                data-testid={`lang-${l}`}
              >
                {t(`language.names.${l}`)}
              </button>
            ))}
          </div>
        </div>
        <p className="shell__subtitle">{t('app.subtitle')}</p>
        <nav aria-label={t('shell.navLabel')} className="shell__nav">
          <ul>
            {MODULES.map((m) => (
              <li key={m}>
                <a href={serialiseHash({ ...view, module: m })} aria-current={m === view.module ? 'page' : undefined}>
                  {t(`modules.${m}`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {issues.length > 0 && <IgnoredSettings issues={issues} onDismiss={dismissIssues} />}

      <main className="shell__main" id="main">
        <h1 ref={heading} tabIndex={-1}>
          {t(`modules.${view.module}`)}
        </h1>
        <p role="status">{view.module === 'overview' ? t('shell.noRelease') : t('shell.notBuilt')}</p>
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

function IgnoredSettings({ issues, onDismiss }: { issues: UrlIssue[]; onDismiss: () => void }) {
  const { t } = useLang();
  let message: string;
  if (issues.some((i) => i.reason === 'too_long')) message = t('link.tooLong');
  else if (issues.some((i) => i.reason === 'unsupported_version')) message = t('link.unsupportedVersion');
  else message = t('link.ignored', { keys: [...new Set(issues.map((i) => i.key))].join(', ') });
  return (
    <div className="shell__notice" role="alert" data-testid="link-notice">
      <p>{message}</p>
      <button type="button" onClick={onDismiss}>
        {t('link.dismiss')}
      </button>
    </div>
  );
}
