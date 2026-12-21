// "Get the data yourself: the FAOSTAT API" (Part C): how to reach the same source, with the independence
// disclaimer next to it. Plain text and links only; no logo, no token, no request made by the app.
import { DEVELOPER_NAME, useLang } from '@/i18n';
import { COMMUNITY_LIBRARIES, DATA_EXAMPLE, DEVELOPER_PORTAL, SIGN_IN_EXAMPLE, TERMS_OF_USE } from './api-links';
import './api-section.css';

export default function ApiSection() {
  const { t, lang } = useLang();
  return (
    <section aria-labelledby="api-heading" className="api-promo" data-testid="api-section">
      <h2 id="api-heading">{t('overview.api.heading')}</h2>
      <p>{t('overview.api.sources')}</p>
      <p>{t('overview.api.register')}</p>
      <ul className="api-promo__links">
        <li>
          <a href={DEVELOPER_PORTAL[lang]} rel="noopener noreferrer" data-testid="api-portal-link">
            {t('overview.api.portalLink')}
          </a>{' '}
          <span className="api-promo__external">{t('overview.api.external')}</span>
        </li>
        <li>
          <a href={TERMS_OF_USE[lang]} rel="noopener noreferrer" data-testid="api-terms-link">
            {t('overview.api.termsLink')}
          </a>{' '}
          <span className="api-promo__external">{t('overview.api.external')}</span>
        </li>
      </ul>
      <h3>{t('overview.api.exampleHeading')}</h3>
      <p>{t('overview.api.exampleIntro')}</p>
      <ol className="api-promo__steps">
        <li>
          {t('overview.api.stepSignIn')}
          <pre className="api-promo__pre" tabIndex={0} role="region" aria-label={t('overview.api.signInLabel')} data-testid="api-example-signin">
            {SIGN_IN_EXAMPLE}
          </pre>
        </li>
        <li>
          {t('overview.api.stepData')}
          <pre className="api-promo__pre" tabIndex={0} role="region" aria-label={t('overview.api.dataLabel')} data-testid="api-example-data">
            {DATA_EXAMPLE}
          </pre>
        </li>
      </ol>
      <p>{t('overview.api.tokenNote')}</p>
      <h3>{t('overview.api.librariesHeading')}</h3>
      <p>{t('overview.api.libraries')}</p>
      <ul className="api-promo__links">
        {COMMUNITY_LIBRARIES.map((lib) => (
          <li key={lib.key}>
            <a href={lib.url} rel="noopener noreferrer" data-testid={`api-lib-${lib.key}`}>
              {t(`overview.api.lib.${lib.key}`)}
            </a>{' '}
            <span className="api-promo__external">{t('overview.api.external')}</span>
          </li>
        ))}
      </ul>
      <p className="api-promo__disclaimer" data-testid="api-disclaimer">
        {t('disclaimer.text', { developer: DEVELOPER_NAME })}
      </p>
    </section>
  );
}
