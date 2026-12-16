// Stable Data Catalogue series detail view (`#/catalogue/<series_id>`, M5-06; R-FAO-01, R-BRAND-06).
import type { TFunction } from 'i18next';
import {
  type CatalogueContext,
  DEFAULT_CATALOGUE_STATE,
  examplesForSeries,
  type Series,
  serialiseHash,
  seriesShownInViews,
  seriesViewLinks,
  sourceReleasesForSeries,
  type ViewState,
} from '@/core';
import type { LoadedRelease } from '@/data';
import { formatNumber, useLang } from '@/i18n';

interface SeriesDetailProps {
  release: LoadedRelease;
  ctx: CatalogueContext;
  series: Series;
  view: ViewState;
  update: (patch: Partial<ViewState>, history?: 'push' | 'replace') => void;
}

const tr = (t: TFunction, key: string, options?: Record<string, unknown>): string =>
  (t as unknown as (k: string, o?: Record<string, unknown>) => string)(key, options);

function provenanceLabel(series: Series, sourcesPublisher: string | null, t: TFunction): string {
  if (series.provenance_class === 'faostat') return t('stories.badges.provenance.faostat');
  if (series.provenance_class === 'supplementary') {
    return t('stories.badges.provenance.supplementary', { publisher: sourcesPublisher ?? series.source_id ?? '—' });
  }
  return t('stories.badges.provenance.derived', { method: series.derived_method_id ?? 'derived' });
}

export function SeriesDetail({ release, ctx, series, view, update }: SeriesDetailProps) {
  const { t, lang } = useLang();
  const sources = sourceReleasesForSeries(series, ctx);
  const coverage = release.coverageBySeriesId.get(series.series_id);
  const derived = release.derivedBySeriesId.get(series.series_id);
  const domainEntry = series.domain
    ? release.domains?.domains.find((d) => d.code.toUpperCase() === series.domain?.toUpperCase())
    : undefined;
  // Views that take an indicator get one they can show; with none, only the area profile is linked.
  const shown = seriesShownInViews(series, release.seriesById, release.derivedBySeriesId.values());
  const viewLinks = shown ? seriesViewLinks(shown) : seriesViewLinks(series).filter((l) => !l.indicator);
  const matchingExamples = examplesForSeries(series.series_id);
  const stableHash = `#/catalogue/${series.series_id}`;
  const publisher = sources[0]?.publisher ?? null;
  const baselineText =
    typeof series.baseline === 'string'
      ? series.baseline
      : series.baseline
        ? `${series.baseline.period} (${series.baseline.provider})`
        : null;

  return (
    <article className="catalogue" data-testid="catalogue-series-detail" data-series-id={series.series_id}>
      <div>
        <button
          type="button"
          className="catalogue__btn"
          data-testid="catalogue-back"
          onClick={() => update({ module: 'catalogue', catalogueSeries: null }, 'push')}
        >
          ← {t('catalogue.detail.back')}
        </button>
      </div>

      <header>
        <h2>{series.label[lang]}</h2>
        <div className="catalogue__badges">
          <span className="catalogue__badge" data-testid="detail-provenance-badge">
            {provenanceLabel(series, publisher, t)}
          </span>
          {series.status === 'experimental' && (
            <span className="catalogue__badge catalogue__badge--experimental" data-testid="detail-experimental-badge">
              {t('stories.badges.experimental')}
            </span>
          )}
          {domainEntry && (
            <span className="catalogue__badge">
              {t(`catalogue.availability.${domainEntry.availability}`)}
            </span>
          )}
        </div>
        <p className="catalogue__meta">
          {t('catalogue.detail.stableLink')}: <code className="catalogue__code">{stableHash}</code>
        </p>
      </header>

      <dl className="catalogue__dl">
        <dt>{t('catalogue.detail.definition')}</dt>
        <dd>{series.definition[lang]}</dd>

        {domainEntry?.reason && (
          <>
            <dt>{t('catalogue.detail.caveats')}</dt>
            <dd data-testid="detail-caveat">
              {domainEntry.reason[lang]}
              {domainEntry.owner_actions.length > 0 && (
                <> ({t('catalogue.domainMeta.ownerActions', { list: domainEntry.owner_actions.join(', ') })})</>
              )}
            </dd>
          </>
        )}

        <dt>{t('catalogue.detail.codes')}</dt>
        <dd data-testid="detail-codes">
          {series.domain && (
            <span>
              {t('catalogue.detail.domain')}: <code className="catalogue__code">{series.domain}</code> ·{' '}
            </span>
          )}
          <span>
            {t('catalogue.detail.item')}: <code className="catalogue__code">{series.item.code}</code> ({series.item.label[lang]},{' '}
            {series.item.taxonomy})
          </span>
          {series.element && (
            <span>
              {' '}· {t('catalogue.detail.element')}: <code className="catalogue__code">{series.element.code}</code> (
              {series.element.label[lang]})
            </span>
          )}
        </dd>

        {series.dimensions.length > 0 && (
          <>
            <dt>{t('catalogue.detail.dimensions')}</dt>
            <dd data-testid="detail-dimensions">
              {series.dimensions.map((dim) => `${dim.name}=${dim.values.join('|')}`).join(', ')}
            </dd>
          </>
        )}

        <dt>{t('catalogue.detail.unit')}</dt>
        <dd>
          <code className="catalogue__code">{series.unit.code}</code> — {series.unit.label[lang]} (×
          {formatNumber(series.unit.multiplier, lang, { digits: 0 })})
        </dd>

        {series.denominator && (
          <>
            <dt>{t('catalogue.detail.denominator')}</dt>
            <dd>{series.denominator[lang]}</dd>
          </>
        )}

        <dt>{t('catalogue.detail.frequency')}</dt>
        <dd>{tr(t, `catalogue.methodologyOptions.${series.period_frequency}`)}</dd>

        {coverage && (
          <>
            <dt>{t('catalogue.detail.coverage')}</dt>
            <dd data-testid="detail-coverage">
              {t('catalogue.detail.coverageValue', {
                areas: formatNumber(coverage.geographies, lang, { digits: 0 }),
                periods: formatNumber(coverage.periods, lang, { digits: 0 }),
                first: coverage.first_period ?? '—',
                last: coverage.last_period ?? '—',
                obs: formatNumber(coverage.observations, lang, { digits: 0 }),
              })}
            </dd>
          </>
        )}

        <dt>{t('catalogue.detail.geoTypes')}</dt>
        <dd>{series.allowed_geo_types.map((gt) => tr(t, `catalogue.geoTypeOptions.${gt}`)).join(', ')}</dd>

        <dt>{t('catalogue.detail.aggregation')}</dt>
        <dd>
          <code className="catalogue__code">{series.aggregation_rule}</code>
        </dd>

        <dt>{t('catalogue.detail.eligibility')}</dt>
        <dd>
          {series.map_eligible ? t('catalogue.detail.mapYes') : t('catalogue.detail.mapNo')} ·{' '}
          {series.rank_eligible ? t('catalogue.detail.rankYes') : t('catalogue.detail.rankNo')}
        </dd>

        {(baselineText || series.emissions_scope || series.gwp_basis) && (
          <>
            <dt>{t('catalogue.detail.climateMeta')}</dt>
            <dd>
              {[
                baselineText ? `${t('catalogue.detail.baseline')}: ${baselineText}` : null,
                series.emissions_scope ? `${t('catalogue.detail.emissionsScope')}: ${series.emissions_scope}` : null,
                series.gwp_basis ? `${t('catalogue.detail.gwpBasis')}: ${series.gwp_basis}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </dd>
          </>
        )}

        {series.uncertainty_type && (
          <>
            <dt>{t('catalogue.detail.uncertainty')}</dt>
            <dd>
              <code className="catalogue__code">{series.uncertainty_type}</code>
            </dd>
          </>
        )}
      </dl>

      <section aria-labelledby="detail-sources-heading">
        <h3 id="detail-sources-heading">{t('catalogue.detail.sourcesHeading')}</h3>
        <dl className="catalogue__dl">
          <dt>{t('catalogue.detail.licence')}</dt>
          <dd>
            <code className="catalogue__code">{series.licence_id}</code>
            {sources[0] ? ` — ${sources[0].licence} (${series.permission_status})` : ` (${series.permission_status})`}
          </dd>
          <dt>{t('catalogue.detail.citation')}</dt>
          <dd>{series.citation}</dd>
          {sources.map((src) => (
            <div key={src.source_release_id} style={{ display: 'contents' }}>
              <dt>
                <code className="catalogue__code">{src.source_release_id}</code>
              </dt>
              <dd>
                {t('catalogue.detail.edition')}: {src.edition} · {t('catalogue.detail.retrieved')}: {src.retrieval_utc}
                {(src.methodology_url || domainEntry?.official_url) && (
                  <>
                    {' '}·{' '}
                    <a
                      href={src.methodology_url ?? domainEntry?.official_url}
                      rel="noopener noreferrer"
                    >
                      {t('catalogue.detail.officialDataset')}
                    </a>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {derived && (
        <section aria-labelledby="detail-derived-heading" data-testid="detail-derived-method">
          <h3 id="detail-derived-heading">{t('catalogue.detail.derivedHeading')}</h3>
          <dl className="catalogue__dl">
            <dt>{t('catalogue.detail.formula')}</dt>
            <dd>
              <code className="catalogue__code">{derived.formula}</code> ({derived.method_id} v{derived.method_version})
            </dd>
            <dt>{t('catalogue.detail.inputs')}</dt>
            <dd>
              {derived.inputs.map((inp) => `${inp.role}: ${inp.series_id} (${inp.source_release_id})`).join('; ')}
            </dd>
            {derived.validity_checks.length > 0 && (
              <>
                <dt>{t('catalogue.detail.validityChecks')}</dt>
                <dd>{derived.validity_checks.join('; ')}</dd>
              </>
            )}
            {derived.assumptions.length > 0 && (
              <>
                <dt>{t('catalogue.detail.assumptions')}</dt>
                <dd>{derived.assumptions.map((a) => a[lang]).join(' ')}</dd>
              </>
            )}
          </dl>
        </section>
      )}

      <section aria-labelledby="detail-views-heading">
        <h3 id="detail-views-heading">{t('catalogue.detail.viewsHeading')}</h3>
        {shown && shown !== series && <p data-testid="detail-annual-note">{t('catalogue.detail.annualNote')}</p>}
        <div className="catalogue__links">
          {viewLinks.map((lnk) => {
            const targetState: ViewState = {
              ...view,
              module: lnk.module,
              indicator: lnk.indicator ?? null,
              commodity: lnk.commodity ?? null,
              catalogue: null,
              catalogueSeries: null,
              story: null,
              storyReduction: null,
              scatter: null,
            };
            return (
              <a
                key={lnk.module}
                href={serialiseHash(targetState)}
                data-testid={`detail-open-${lnk.module}`}
                onClick={(e) => {
                  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  update(targetState, 'push');
                }}
              >
                {tr(t, lnk.labelKey)}
              </a>
            );
          })}
          <a
            href={serialiseHash({
              ...view,
              module: 'build',
              release: release.pointer.release_id,
              catalogue: null,
              catalogueSeries: null,
            })}
            data-testid="detail-open-build"
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              update(
                {
                  module: 'build',
                  release: release.pointer.release_id,
                  catalogue: null,
                  catalogueSeries: null,
                },
                'push',
              );
            }}
          >
            {t('catalogue.links.openBuild')}
          </a>
        </div>
      </section>

      {matchingExamples.length > 0 && (
        <section aria-labelledby="detail-examples-heading" data-testid="detail-examples">
          <h3 id="detail-examples-heading">{t('catalogue.links.examplesHeading')}</h3>
          <ul className="catalogue__list">
            {matchingExamples.map((ex) => {
              const targetState: ViewState = {
                ...view,
                module: 'catalogue',
                release: release.pointer.release_id,
                catalogueSeries: null,
                catalogue: { ...DEFAULT_CATALOGUE_STATE, tab: 'examples' },
              };
              return (
                <li key={ex.id}>
                  <a
                    href={serialiseHash(targetState)}
                    data-testid={`detail-example-${ex.id}`}
                    onClick={(e) => {
                      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      update(targetState, 'push');
                    }}
                  >
                    {tr(t, `gallery.examples.${ex.id}.title`)}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </article>
  );
}
