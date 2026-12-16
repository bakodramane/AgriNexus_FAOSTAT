// Data Catalogue module (M5-06; R-MOD-01, R-FAO-01, R-FAO-05, R-EXP-01, R-BRAND-06, P-CA-01, P-SH-19).
// Displays verified indicators published in the active release, every live FAOSTAT domain from
// catalogue/domains.json with its exact availability state and proposed roadmap, and the glossary/almanac.
import { Suspense, useMemo } from 'react';
import type { TFunction } from 'i18next';
import {
  CATALOGUE_AVAILABILITIES,
  CATALOGUE_COVERAGES,
  CATALOGUE_METHODOLOGIES,
  type CatalogueAvailabilityFilter,
  type CatalogueContext,
  type CatalogueCoverageFilter,
  type CatalogueGroupBy,
  type CatalogueMethodologyFilter,
  type CatalogueState,
  type CatalogueTab,
  DEFAULT_CATALOGUE_STATE,
  domainSummaryCounts,
  filterCatalogueDomains,
  filterCatalogueSeries,
  GALLERY_EXAMPLES,
  groupCatalogueSeries,
  type Series,
  serialiseHash,
  type ViewState,
} from '@/core';
import { useCatalogueExtras, useDataClient, useReleaseState } from '@/data';
import { formatNumber, useLang } from '@/i18n';
import { lazyModule } from '@/ui/lazyModule';
import { GlossarySection } from './GlossarySection';
import { SeriesDetail } from './SeriesDetail';
import './catalogue.css';

const ExampleGallery = lazyModule(() => import('./ExampleGallery'));

interface CatalogueModuleProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, history?: 'push' | 'replace') => void;
}

const GEO_TYPES = ['country', 'territory', 'aggregate', 'historical', 'custom'] as const;
const SOURCE_FILTERS = ['faostat', 'supplementary', 'derived'] as const;
const ROADMAP_CRITERIA = ['demand', 'coverage', 'quality', 'relevance', 'licence', 'size'] as const;

const tr = (t: TFunction, key: string, options?: Record<string, unknown>): string =>
  (t as unknown as (k: string, o?: Record<string, unknown>) => string)(key, options);

function isDefaultCatalogue(c: CatalogueState): boolean {
  return (
    c.tab === DEFAULT_CATALOGUE_STATE.tab &&
    c.groupBy === DEFAULT_CATALOGUE_STATE.groupBy &&
    c.query === null &&
    c.theme === null &&
    c.domain === null &&
    c.item === null &&
    c.geography === null &&
    c.source === null &&
    c.coverage === null &&
    c.availability === null &&
    c.licence === null &&
    c.release === null &&
    c.methodology === null
  );
}

function provenanceBadge(series: Series, t: TFunction): string {
  if (series.provenance_class === 'faostat') return t('stories.badges.provenance.faostat');
  if (series.provenance_class === 'supplementary') {
    return t('stories.badges.provenance.supplementary', { publisher: series.source_id ?? '—' });
  }
  return t('stories.badges.provenance.derived', { method: series.derived_method_id ?? 'derived' });
}

export function CatalogueModule({ view, update }: CatalogueModuleProps) {
  const { t, lang } = useLang();
  const client = useDataClient();
  const { release } = useReleaseState();
  const extras = useCatalogueExtras();

  const catState: CatalogueState = view.catalogue ?? DEFAULT_CATALOGUE_STATE;

  const setCat = (patch: Partial<CatalogueState>, history: 'push' | 'replace' = 'replace') => {
    const next: CatalogueState = { ...catState, ...patch };
    update(
      {
        module: 'catalogue',
        catalogueSeries: null,
        catalogue: isDefaultCatalogue(next) ? null : next,
      },
      history,
    );
  };

  const ctx: CatalogueContext | null = useMemo(() => {
    if (!release) return null;
    return {
      series: release.series,
      geographies: release.geographies,
      geoById: release.geoById,
      sources: release.sources,
      sourceById: release.sourceById,
      domains: release.domains,
      derivedBySeriesId: release.derivedBySeriesId,
      coverageBySeriesId: release.coverageBySeriesId,
    };
  }, [release]);

  const themeOptions = useMemo(() => {
    if (!release) return [];
    const seen = new Map<string, { id: string; label: string; order: number }>();
    for (const s of release.series) {
      for (const th of s.themes ?? []) {
        if (!seen.has(th.id)) seen.set(th.id, { id: th.id, label: th.label[lang], order: th.order });
      }
    }
    return [...seen.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  }, [release, lang]);

  const domainOptions = useMemo(() => {
    if (!release) return [];
    if (release.domains) {
      return release.domains.domains.map((d) => ({ code: d.code, name: d.name }));
    }
    const codes = [...new Set(release.series.map((s) => s.domain).filter((d): d is string => Boolean(d)))].sort();
    return codes.map((code) => ({ code, name: code }));
  }, [release]);

  const licenceOptions = useMemo(() => {
    if (!release) return [];
    const set = new Set<string>();
    for (const s of release.series) set.add(s.licence_id);
    for (const d of release.domains?.domains ?? []) {
      for (const lic of d.licence_ids) set.add(lic);
    }
    return [...set].sort();
  }, [release]);

  const filteredSeries = useMemo(() => (ctx ? filterCatalogueSeries(ctx, catState) : []), [ctx, catState]);
  const groupedSeries = useMemo(
    () => (release ? groupCatalogueSeries(filteredSeries, catState.groupBy, release.domains) : []),
    [filteredSeries, catState.groupBy, release],
  );
  const filteredDomains = useMemo(
    () => (release ? filterCatalogueDomains(release.domains, catState) : []),
    [release, catState],
  );
  const domainCounts = useMemo(() => (release ? domainSummaryCounts(release.domains) : null), [release]);

  if (!release || !ctx) {
    return <p role="status">{t('data.loading')}</p>;
  }

  if (extras.status === 'failed') {
    return (
      <section className="catalogue" data-testid="catalogue-module">
        <div className="catalogue__error" role="alert" data-testid="catalogue-extras-error">
          <p>{t(`data.errors.${extras.error}`)}</p>
          <button
            type="button"
            className="catalogue__btn"
            data-testid="catalogue-extras-retry"
            onClick={() => void client.ensureCatalogueExtras()}
          >
            {t('data.retry')}
          </button>
        </div>
      </section>
    );
  }

  if (extras.status !== 'ready') {
    return <p role="status">{t('data.loading')}</p>;
  }

  // Stable series detail entry: #/catalogue/<series_id>
  if (view.catalogueSeries) {
    const selected = release.seriesById.get(view.catalogueSeries);
    if (!selected) {
      return (
        <section className="catalogue" data-testid="catalogue-module">
          <p>{t('catalogue.detail.notFound')}</p>
          <button
            type="button"
            className="catalogue__btn"
            onClick={() => update({ module: 'catalogue', catalogueSeries: null }, 'push')}
          >
            ← {t('catalogue.detail.back')}
          </button>
        </section>
      );
    }
    return <SeriesDetail release={release} ctx={ctx} series={selected} view={view} update={update} />;
  }

  const tabs: { id: CatalogueTab; label: string }[] = [
    { id: 'series', label: t('catalogue.tabs.series', { count: filteredSeries.length }) },
    { id: 'domains', label: t('catalogue.tabs.domains', { count: filteredDomains.length }) },
    { id: 'examples', label: t('catalogue.tabs.examples', { count: GALLERY_EXAMPLES.length }) },
    { id: 'glossary', label: t('catalogue.tabs.glossary') },
  ];

  return (
    <section className="catalogue" data-testid="catalogue-module">
      <p className="catalogue__meta">{t('catalogue.intro')}</p>

      <div className="catalogue__banner" data-testid="catalogue-coverage-banner">
        {domainCounts && release.domains ? (
          <>
            <p data-testid="catalogue-domain-counts">
              <strong>
                {t('catalogue.coverageBanner', {
                  inAgriNexus: domainCounts.inAgriNexus,
                  totalLive: domainCounts.totalLive,
                  atSource: domainCounts.atSourceNotIntegrated,
                  restricted: domainCounts.restrictedOrPending,
                  date: release.domains.catalogue_date,
                })}
              </strong>
            </p>
            <p className="catalogue__meta">{t('catalogue.neverCompleteNote')}</p>
          </>
        ) : (
          <p>{t('catalogue.noDomains')}</p>
        )}
      </div>

      <div className="catalogue__tabs" role="group" aria-label={t('catalogue.tabsLabel')}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className="catalogue__tab"
            aria-pressed={catState.tab === tab.id}
            data-testid={`catalogue-tab-${tab.id}`}
            onClick={() => setCat({ tab: tab.id }, 'push')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Announces what a filter left: the count on the tab changes silently (WCAG 4.1.3). */}
      <p className="visually-hidden" role="status" data-testid="catalogue-result-count">
        {tabs.find((tab) => tab.id === (catState.tab === 'domains' ? 'domains' : 'series'))?.label}
      </p>

      {/* Filter bar (R-EXP-01: all 9 facets persisted in URL; omitted on Example Gallery tab) */}
      {catState.tab !== 'examples' && (
      <form
        className="catalogue__filters"
        aria-label={t('catalogue.filtersHeading')}
        onSubmit={(e) => e.preventDefault()}
        data-testid="catalogue-filters"
      >
        <label>
          {t('catalogue.filters.query')}
          <input
            type="search"
            value={catState.query ?? ''}
            placeholder={t('catalogue.filters.queryPlaceholder')}
            data-testid="catalogue-filter-query"
            onChange={(e) => setCat({ query: e.target.value.trim() ? e.target.value : null })}
          />
        </label>

        {catState.tab !== 'glossary' && (
          <>
            <label>
              {t('catalogue.filters.availability')}
              <select
                value={catState.availability ?? ''}
                data-testid="catalogue-filter-availability"
                onChange={(e) =>
                  setCat({ availability: (e.target.value || null) as CatalogueAvailabilityFilter | null })
                }
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {CATALOGUE_AVAILABILITIES.map((av) => (
                  <option key={av} value={av}>
                    {t(`catalogue.availability.${av}`)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('catalogue.filters.domain')}
              <select
                value={catState.domain ?? ''}
                data-testid="catalogue-filter-domain"
                onChange={(e) => setCat({ domain: e.target.value || null })}
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {domainOptions.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('catalogue.filters.theme')}
              <select
                value={catState.theme ?? ''}
                data-testid="catalogue-filter-theme"
                onChange={(e) => setCat({ theme: e.target.value || null })}
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {themeOptions.map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('catalogue.filters.licence')}
              <select
                value={catState.licence ?? ''}
                data-testid="catalogue-filter-licence"
                onChange={(e) => setCat({ licence: e.target.value || null })}
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {licenceOptions.map((lic) => (
                  <option key={lic} value={lic}>
                    {lic}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        {catState.tab === 'series' && (
          <>
            <label>
              {t('catalogue.filters.item')}
              <input
                type="search"
                value={catState.item ?? ''}
                placeholder={t('catalogue.filters.itemPlaceholder')}
                data-testid="catalogue-filter-item"
                onChange={(e) => setCat({ item: e.target.value.trim() ? e.target.value : null })}
              />
            </label>

            <label>
              {t('catalogue.filters.geography')}
              <select
                value={catState.geography ?? ''}
                data-testid="catalogue-filter-geography"
                onChange={(e) => setCat({ geography: e.target.value || null })}
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {GEO_TYPES.map((gt) => (
                  <option key={gt} value={gt}>
                    {tr(t, `catalogue.geoTypeOptions.${gt}`)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('catalogue.filters.source')}
              <select
                value={catState.source ?? ''}
                data-testid="catalogue-filter-source"
                onChange={(e) => setCat({ source: e.target.value || null })}
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {SOURCE_FILTERS.map((sf) => (
                  <option key={sf} value={sf}>
                    {tr(t, `catalogue.sourceOptions.${sf}`)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('catalogue.filters.coverage')}
              <select
                value={catState.coverage ?? ''}
                data-testid="catalogue-filter-coverage"
                onChange={(e) =>
                  setCat({ coverage: (e.target.value || null) as CatalogueCoverageFilter | null })
                }
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {CATALOGUE_COVERAGES.map((c) => (
                  <option key={c} value={c}>
                    {tr(t, `catalogue.coverageOptions.${c}`)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('catalogue.filters.release')}
              <select
                value={catState.release ?? ''}
                data-testid="catalogue-filter-release"
                onChange={(e) => setCat({ release: e.target.value || null })}
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {release.sources.map((src) => (
                  <option key={src.source_release_id} value={src.source_release_id}>
                    {src.source_release_id}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {t('catalogue.filters.methodology')}
              <select
                value={catState.methodology ?? ''}
                data-testid="catalogue-filter-methodology"
                onChange={(e) =>
                  setCat({ methodology: (e.target.value || null) as CatalogueMethodologyFilter | null })
                }
              >
                <option value="">{t('catalogue.filters.all')}</option>
                {CATALOGUE_METHODOLOGIES.map((m) => (
                  <option key={m} value={m}>
                    {tr(t, `catalogue.methodologyOptions.${m}`)}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        <div className="catalogue__filters-actions">
          <button
            type="button"
            className="catalogue__btn"
            data-testid="catalogue-filter-reset"
            onClick={() =>
              setCat({
                query: null,
                theme: null,
                domain: null,
                item: null,
                geography: null,
                source: null,
                coverage: null,
                availability: null,
                licence: null,
                release: null,
                methodology: null,
              })
            }
          >
            {t('catalogue.filters.reset')}
          </button>
        </div>
      </form>
      )}

      {/* Series tab */}
      {catState.tab === 'series' && (
        <>
          <div className="catalogue__group-switch" role="group" aria-label={t('catalogue.groupByLabel')}>
            <span>{t('catalogue.groupByLabel')}</span>
            {(['domain', 'theme'] as CatalogueGroupBy[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className="catalogue__btn"
                aria-pressed={catState.groupBy === mode}
                data-testid={`catalogue-group-${mode}`}
                onClick={() => setCat({ groupBy: mode })}
              >
                {t(`catalogue.groupBy.${mode}`)}
              </button>
            ))}
          </div>

          {groupedSeries.length === 0 ? (
            <p data-testid="catalogue-empty">{t('catalogue.noSeriesMatch')}</p>
          ) : (
            <div className="catalogue__groups" data-testid="catalogue-series-groups">
              {groupedSeries.map((grp) => (
                <section key={grp.id} className="catalogue__group" data-testid={`catalogue-group-section-${grp.id}`}>
                  <h2>
                    <span>{grp.label[lang]}</span>
                    <span className="catalogue__badge">{grp.series.length}</span>
                  </h2>
                  <ul className="catalogue__list">
                    {grp.series.map((s) => {
                      const cov = release.coverageBySeriesId.get(s.series_id);
                      const href = serialiseHash({
                        ...view,
                        module: 'catalogue',
                        catalogueSeries: s.series_id,
                        catalogue: null,
                      });
                      return (
                        <li key={s.series_id} className="catalogue__card" data-testid={`catalogue-series-${s.series_id}`}>
                          <h3 className="catalogue__card-title">
                            <a
                              href={href}
                              onClick={(e) => {
                                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                                e.preventDefault();
                                update({ module: 'catalogue', catalogueSeries: s.series_id }, 'push');
                              }}
                            >
                              {s.label[lang]}
                            </a>
                          </h3>
                          <div className="catalogue__badges">
                            <span className="catalogue__badge">{provenanceBadge(s, t)}</span>
                            <span className="catalogue__badge">{s.licence_id}</span>
                            <span className="catalogue__badge">
                              {tr(t, `catalogue.methodologyOptions.${s.period_frequency}`)}
                            </span>
                            {s.status === 'experimental' && (
                              <span className="catalogue__badge catalogue__badge--experimental">
                                {t('stories.badges.experimental')}
                              </span>
                            )}
                          </div>
                          <p className="catalogue__meta">
                            <code className="catalogue__code">{s.series_id}</code> · {s.unit.label[lang]} ({s.unit.code})
                            {cov && (
                              <>
                                {' '}· {formatNumber(cov.geographies, lang, { digits: 0 })} areas · {cov.first_period ?? '—'}–
                                {cov.last_period ?? '—'}
                              </>
                            )}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {/* Domains & Proposed Roadmap tab */}
      {catState.tab === 'domains' && (
        <div className="catalogue" data-testid="catalogue-domains-view">
          {release.domains ? (
            <>
              <div>
                <h2>{t('catalogue.roadmap.heading')}</h2>
                <p className="catalogue__meta">{t('catalogue.roadmap.proposedNotice')}</p>
                <p className="catalogue__meta" data-testid="catalogue-non-faostat-note">
                  {release.domains.non_faostat_note[lang]}
                </p>
              </div>

              {filteredDomains.length === 0 ? (
                <p>{t('catalogue.noDomainsMatch')}</p>
              ) : (
                <ul className="catalogue__list" data-testid="catalogue-domain-list">
                  {filteredDomains.map((d) => (
                    <li
                      key={d.code}
                      className="catalogue__card"
                      data-testid={`catalogue-domain-${d.code}`}
                      data-availability={d.availability}
                    >
                      <h3 className="catalogue__card-title">
                        <code className="catalogue__code">{d.code}</code> — {d.name}
                      </h3>
                      <div className="catalogue__badges">
                        <span
                          className={`catalogue__badge${
                            d.availability === 'in_agrinexus'
                              ? ' catalogue__badge--in'
                              : d.availability === 'restricted_or_pending'
                                ? ' catalogue__badge--restricted'
                                : ''
                          }`}
                          data-testid={`domain-availability-${d.code}`}
                        >
                          {t(`catalogue.availability.${d.availability}`)}
                        </span>
                        <span className="catalogue__badge">
                          {t(`catalogue.roadmap.priorities.${d.roadmap.priority}`)}
                        </span>
                        {d.experimental && (
                          <span className="catalogue__badge catalogue__badge--experimental">
                            {t('stories.badges.experimental')}
                          </span>
                        )}
                      </div>

                      <p className="catalogue__meta">
                        {t('catalogue.domainMeta.group')}: {d.group} · {t('catalogue.domainMeta.faoDate')}: {d.fao_date}
                        {d.file_size && <> · {t('catalogue.domainMeta.size')}: {d.file_size}</>}
                        {d.file_rows !== null && (
                          <> · {t('catalogue.domainMeta.rows')}: {formatNumber(d.file_rows, lang, { digits: 0 })}</>
                        )}
                      </p>

                      {d.reason && (
                        <p className="catalogue__reason" data-testid={`domain-reason-${d.code}`}>
                          {d.reason[lang]}
                          {d.owner_actions.length > 0 && (
                            <> ({t('catalogue.domainMeta.ownerActions', { list: d.owner_actions.join(', ') })})</>
                          )}
                          {d.decisions.length > 0 && (
                            <> [{t('catalogue.domainMeta.decisions', { list: d.decisions.join(', ') })}]</>
                          )}
                        </p>
                      )}

                      <div className="catalogue__links">
                        <a href={d.official_url} rel="noopener noreferrer">
                          {t('catalogue.domainMeta.officialLink')}
                        </a>
                        <a href={d.bulk_url} rel="noopener noreferrer">
                          {t('catalogue.domainMeta.bulkLink')}
                        </a>
                        {d.series_count > 0 && (
                          <button
                            type="button"
                            className="catalogue__btn"
                            onClick={() => setCat({ tab: 'series', domain: d.code }, 'push')}
                          >
                            {t('catalogue.domainMeta.viewSeries', { count: d.series_count })}
                          </button>
                        )}
                      </div>

                      <details className="catalogue__roadmap">
                        <summary>{t('catalogue.roadmap.detailsSummary')}</summary>
                        <dl className="catalogue__dl">
                          {ROADMAP_CRITERIA.map((crit) => (
                            <div key={crit} style={{ display: 'contents' }}>
                              <dt>{t(`catalogue.roadmap.criteria.${crit}`)}</dt>
                              <dd>{d.roadmap.reasons[crit][lang]}</dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                    </li>
                  ))}
                </ul>
              )}

              {release.domains.supplementary_sources.length > 0 && (
                <section aria-labelledby="catalogue-sup-heading" data-testid="catalogue-supplementary">
                  <h2 id="catalogue-sup-heading">{t('catalogue.supplementaryHeading')}</h2>
                  <p className="catalogue__meta">{t('catalogue.supplementaryIntro')}</p>
                  <ul className="catalogue__list">
                    {release.domains.supplementary_sources.map((sup) => (
                      <li key={sup.source_id} className="catalogue__card" data-testid={`catalogue-sup-${sup.source_id}`}>
                        <h3 className="catalogue__card-title">{sup.name[lang]}</h3>
                        <div className="catalogue__badges">
                          <span className="catalogue__badge">{t(`catalogue.availability.${sup.availability}`)}</span>
                          <span className="catalogue__badge">{sup.licence_id}</span>
                        </div>
                        <p className="catalogue__reason">{sup.reason[lang]}</p>
                        <div className="catalogue__links">
                          <a href={sup.official_url} rel="noopener noreferrer">
                            {t('catalogue.domainMeta.officialLink')}
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <p>{t('catalogue.noDomains')}</p>
          )}
        </div>
      )}

      {/* Example gallery tab (lazy-loaded chunk, M5-07, R-FAO-02) */}
      {catState.tab === 'examples' && (
        <Suspense fallback={<p role="status">{t('data.loading')}</p>}>
          <ExampleGallery release={release} view={view} update={update} />
        </Suspense>
      )}

      {/* Glossary & Almanac tab */}
      {catState.tab === 'glossary' && <GlossarySection release={release} query={catState.query} />}
    </section>
  );
}
