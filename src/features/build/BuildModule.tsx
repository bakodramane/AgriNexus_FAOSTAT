// "Build with FAOSTAT" hub (M5-08; R-MOD-01, R-FAO-03, R-FAO-06, R-BRAND-01 to R-BRAND-07, P-BU-01, D-130).
// Lazy-loaded as its own Vite chunk from App.tsx. "FAOSTAT" is strictly descriptive with explicit
// non-endorsement wording (owner action 13). Never invents API endpoints or displays unverified figures.
import { useState } from 'react';
import type { TFunction } from 'i18next';
import {
  BUILD_EXTERNAL_LINKS,
  BUILD_RECIPES,
  CAPACITY_TEMPLATES,
  DEFAULT_CATALOGUE_STATE,
  serialiseHash,
  type ViewState,
} from '@/core';
import { useReleaseState } from '@/data';
import { DEVELOPER_NAME, useLang } from '@/i18n';
import './build.css';

export interface BuildModuleProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, history?: 'push' | 'replace') => void;
}

const tr = (t: TFunction, key: string, options?: Record<string, unknown>): string =>
  (t as unknown as (k: string, o?: Record<string, unknown>) => string)(key, options);

const trList = (t: TFunction, key: string): string[] => {
  const raw = (t as unknown as (k: string, o?: Record<string, unknown>) => unknown)(key, { returnObjects: true });
  return Array.isArray(raw) ? raw.map(String) : [];
};

interface CopyBlockProps {
  id: string;
  label: string;
  text: string;
  copiedId: string | null;
  onCopy: (id: string, text: string) => void;
  t: TFunction;
}

function CopyBlock({ id, label, text, copiedId, onCopy, t }: CopyBlockProps) {
  const isCopied = copiedId === id;
  return (
    <div className="build__code-block">
      <div className="build__code-bar">
        <span className="build__code-label">{label}</span>
        <button
          type="button"
          className="build__btn"
          data-testid={`build-copy-${id}`}
          aria-label={`${isCopied ? t('build.copied') : t('build.copy')}: ${label}`}
          onClick={() => onCopy(id, text)}
        >
          {isCopied ? t('build.copied') : t('build.copy')}
        </button>
      </div>
      <pre className="build__pre" tabIndex={0} role="region" aria-label={label}>
        <code>{text}</code>
      </pre>
    </div>
  );
}

export function BuildModule({ view, update }: BuildModuleProps) {
  const { t, lang } = useLang();
  const { release } = useReleaseState();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string>('');

  const releaseId = release?.pointer.release_id ?? view.release ?? null;
  const portalUrl = lang === 'fr' ? BUILD_EXTERNAL_LINKS.faostatPortalFr.url : BUILD_EXTERNAL_LINKS.faostatPortalEn.url;

  const handleCopy = (id: string, text: string) => {
    const done = () => {
      setCopiedId(id);
      setCopyStatus(t('build.copiedAnnouncement', { id }));
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(done, done);
    } else {
      done();
    }
  };

  const openCatalogue = () =>
    update(
      {
        module: 'catalogue',
        release: releaseId,
        catalogueSeries: null,
        catalogue: null,
      },
      'push',
    );

  const openGallery = () =>
    update(
      {
        module: 'catalogue',
        release: releaseId,
        catalogueSeries: null,
        catalogue: { ...DEFAULT_CATALOGUE_STATE, tab: 'examples' },
      },
      'push',
    );

  const bulkSteps = trList(t, 'build.bulk.steps');
  const tutorialSteps = trList(t, 'build.capacity.steps');
  const internationalPoints = trList(t, 'build.capacity.internationalPoints');
  const nationalPoints = trList(t, 'build.capacity.nationalPoints');

  const catalogueHref = serialiseHash({
    ...view,
    module: 'catalogue',
    release: releaseId,
    catalogueSeries: null,
    catalogue: null,
  });
  const galleryHref = serialiseHash({
    ...view,
    module: 'catalogue',
    release: releaseId,
    catalogueSeries: null,
    catalogue: { ...DEFAULT_CATALOGUE_STATE, tab: 'examples' },
  });

  return (
    <div className="build" data-testid="build-module">
      <p className="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="build-copy-status">
        {copyStatus}
      </p>

      {/* Non-endorsement banner and official FAOSTAT link (R-BRAND-01 to R-BRAND-07) */}
      <section className="build__banner" aria-labelledby="build-brand-heading" data-testid="build-brand-banner">
        <h2 id="build-brand-heading">{t('build.brand.heading')}</h2>
        <p>{t('build.brand.disclaimer', { developer: DEVELOPER_NAME })}</p>
        <p>{t('build.brand.descriptiveNote')}</p>
        <div className="build__links">
          <a href={portalUrl} rel="noopener noreferrer" data-testid="build-official-portal">
            {t('build.brand.portalLink')}
          </a>
          <a href={BUILD_EXTERNAL_LINKS.faoTerms.url} rel="noopener noreferrer" data-testid="build-fao-terms">
            {t('build.brand.termsLink')}
          </a>
          <a
            href={catalogueHref}
            data-testid="build-to-catalogue"
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              openCatalogue();
            }}
          >
            {t('build.links.openCatalogue')}
          </a>
          <a
            href={galleryHref}
            data-testid="build-to-gallery"
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              openGallery();
            }}
          >
            {t('build.links.openGallery')}
          </a>
        </div>
      </section>

      {/* 1. Verified Bulk-Download Workflow */}
      <section className="build__section" aria-labelledby="build-bulk-heading" data-testid="build-section-bulk">
        <h2 id="build-bulk-heading">{t('build.bulk.heading')}</h2>
        <p>{t('build.bulk.intro')}</p>
        <ol className="build__steps">
          {bulkSteps.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ol>
        <dl className="build__dl">
          <dt>{t('build.bulk.catalogueLabel')}</dt>
          <dd>
            <a
              href={BUILD_EXTERNAL_LINKS.bulkCatalogueJson.url}
              rel="noopener noreferrer"
              data-testid="build-bulk-catalogue-link"
            >
              <code>{BUILD_EXTERNAL_LINKS.bulkCatalogueJson.url}</code>
            </a>
          </dd>
          <dt>{t('build.bulk.columnsLabel')}</dt>
          <dd>
            <code>Area Code, Area Code (M49), Area, Item Code, Item, Element Code, Element, Year, Unit, Value, Flag</code>
          </dd>
          <dt>{t('build.bulk.apostropheLabel')}</dt>
          <dd>{t('build.bulk.apostropheNote')}</dd>
          <dt>{t('build.bulk.flagsLabel')}</dt>
          <dd>{t('build.bulk.flagsNote')}</dd>
        </dl>
      </section>

      {/* 2. Official FAOSTAT API Documentation (no invented endpoints; login required) */}
      <section className="build__section" aria-labelledby="build-api-heading" data-testid="build-section-api">
        <h2 id="build-api-heading">{t('build.api.heading')}</h2>
        <p>{t('build.api.intro')}</p>
        <p className="build__callout" data-testid="build-api-login-note">
          <strong>{t('build.api.loginNotice')}</strong>
        </p>
        <p className="build__meta">
          {t('build.api.verifiedOn', { date: BUILD_EXTERNAL_LINKS.faostatApiAnnouncement.checkedDate })}
        </p>
        <div className="build__links">
          <a
            href={BUILD_EXTERNAL_LINKS.faostatApiAnnouncement.url}
            rel="noopener noreferrer"
            data-testid="build-api-doc-link"
          >
            {t('build.api.docLink')}
          </a>
          <a
            href={BUILD_EXTERNAL_LINKS.faostatDeveloperSignIn.url}
            rel="noopener noreferrer"
            data-testid="build-api-signin-link"
          >
            {t('build.api.signInLink')}
          </a>
          <a href={portalUrl} rel="noopener noreferrer">
            {t('build.brand.portalLink')}
          </a>
        </div>
      </section>

      {/* 3. Tested Recipes (Python, R, TypeScript) */}
      <section className="build__section" aria-labelledby="build-recipes-heading" data-testid="build-section-recipes">
        <h2 id="build-recipes-heading">{t('build.recipes.heading')}</h2>
        <p>{t('build.recipes.intro')}</p>

        <div className="build__cards">
          {BUILD_RECIPES.map((recipe) => {
            const galleryTargetHash = serialiseHash({
              ...view,
              module: 'catalogue',
              release: releaseId,
              catalogueSeries: null,
              catalogue: { ...DEFAULT_CATALOGUE_STATE, tab: 'examples' },
            });
            return (
              <article
                key={recipe.id}
                className="build__card"
                data-testid={`build-recipe-${recipe.id}`}
                data-ci-status={recipe.ciStatus}
              >
                <header className="build__card-header">
                  <h3>{tr(t, `build.recipes.items.${recipe.id}.title`)}</h3>
                  <div className="build__badges">
                    <span className="build__badge">{tr(t, `build.recipes.items.${recipe.id}.language`)}</span>
                    <span className="build__badge build__badge--ok" data-testid={`build-recipe-status-${recipe.id}`}>
                      {tr(t, `build.recipes.status.${recipe.ciStatus}`)}
                    </span>
                    <span className="build__badge">{t('build.recipes.liveManualBadge')}</span>
                  </div>
                </header>

                <p>{tr(t, `build.recipes.items.${recipe.id}.summary`)}</p>

                <dl className="build__dl">
                  <dt>{t('build.recipes.toolchainLabel')}</dt>
                  <dd>
                    <code>{recipe.pinnedToolchain}</code>
                  </dd>
                  <dt>{t('build.recipes.filesLabel')}</dt>
                  <dd>
                    <code>{recipe.entryFile}</code> · <code>{recipe.readmeEn}</code> · <code>{recipe.readmeFr}</code>
                  </dd>
                  <dt>{t('build.recipes.expectedLabel')}</dt>
                  <dd>
                    <code>{recipe.expectedFile}</code> — {t('build.recipes.syntheticExpectedNote')}
                  </dd>
                  <dt>{t('build.recipes.ciStatusLabel')}</dt>
                  <dd>{tr(t, `build.recipes.items.${recipe.id}.ciDetail`)}</dd>
                </dl>

                <CopyBlock
                  id={`recipe-${recipe.id}-ci`}
                  label={t('build.recipes.ciCommandLabel')}
                  text={recipe.ciCommand}
                  copiedId={copiedId}
                  onCopy={handleCopy}
                  t={t}
                />

                <CopyBlock
                  id={`recipe-${recipe.id}-manual`}
                  label={t('build.recipes.manualCommandLabel')}
                  text={recipe.manualCommand}
                  copiedId={copiedId}
                  onCopy={handleCopy}
                  t={t}
                />

                <div className="build__links">
                  <a
                    href={galleryTargetHash}
                    className="build__btn"
                    data-testid={`build-recipe-gallery-${recipe.id}`}
                    onClick={(e) => {
                      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      openGallery();
                    }}
                  >
                    {t('build.recipes.matchingGalleryLink', {
                      example: tr(t, `gallery.examples.${recipe.galleryExampleId}.title`),
                    })}
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Capacity Development Tutorial & Templates (R-FAO-06) */}
      <section className="build__section" aria-labelledby="build-capacity-heading" data-testid="build-section-capacity">
        <h2 id="build-capacity-heading">{t('build.capacity.heading')}</h2>
        <p>{t('build.capacity.intro')}</p>

        <h3>{t('build.capacity.comparisonHeading')}</h3>
        <div className="build__comparison" data-testid="build-international-vs-national">
          <div className="build__comparison-col">
            <h4>{t('build.capacity.internationalHeading')}</h4>
            <ul className="build__steps">
              {internationalPoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>
          </div>
          <div className="build__comparison-col">
            <h4>{t('build.capacity.nationalHeading')}</h4>
            <ul className="build__steps">
              {nationalPoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>
          </div>
        </div>

        <h3>{t('build.capacity.tutorialHeading')}</h3>
        <ol className="build__steps">
          {tutorialSteps.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ol>

        <h3>{t('build.capacity.templatesHeading')}</h3>
        <p className="build__meta">{t('build.capacity.templatesNote')}</p>
        <div className="build__cards">
          {CAPACITY_TEMPLATES.map((tpl) => (
            <CopyBlock
              key={tpl.id}
              id={`template-${tpl.id}`}
              label={`${tr(t, `build.capacity.templates.${tpl.id}`)} (${tpl.filename})`}
              text={tpl.skeleton}
              copiedId={copiedId}
              onCopy={handleCopy}
              t={t}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

export default BuildModule;
