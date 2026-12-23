// Release-pinned Example Gallery (M5-07; R-FAO-02, R-BRAND-06, R-UX-04, R-STAT-01 to R-STAT-04,
// D-117, D-123, D-128, D-129). Lazy-loaded as its own Vite chunk from CatalogueModule.
// Zero hardcoded numbers or country-specific claims: every displayed figure is computed live from
// the loaded release using existing core functions.
import { useMemo, useState } from 'react';
import type { TFunction } from 'i18next';
import { licenceHref, StateMessage } from '@/ui';
import {
  buildProductionTradeFoodSecurityStory,
  buildScatter,
  compareSeries,
  type EvaluatedGalleryExample,
  type EvaluatedGalleryInput,
  evaluateGalleryExample,
  GALLERY_EXAMPLES,
  type GalleryContext,
  type GalleryExampleKind,
  isFlagFForecast,
  type Observation,
  partnerBreakdown,
  type PartnerValue,
  pickGalleryGeography,
  type Series,
  serialiseHash,
  type StoryLoadState,
  type StorySeriesSlot,
  tradeConcentration,
  type ViewState,
} from '@/core';
import { type LatestValue, type LoadedRelease, useLatestValues, useSeries, useTradeRows } from '@/data';
import { formatNumber, useLang } from '@/i18n';

export interface ExampleGalleryProps {
  release: LoadedRelease;
  view: ViewState;
  update: (patch: Partial<ViewState>, history?: 'push' | 'replace') => void;
}

type KindFilter = 'all' | GalleryExampleKind;

const LIVE_SERIES_IDS = [
  'faostat.qcl.56.5510',
  'faostat.qcl.56.5412',
  'faostat.qcl.15.5510',
  'derived.share_of_world.qcl.56.5510',
  'faostat.fs.210041.6121',
  'faostat.fs.210401.6121',
  'faostat.cahd.70040.6226',
  'faostat.cahd.7005.6121',
  'faostat.tcl.15.5610',
  'derived.trade_balance.tcl.15.quantity',
  'derived.import_dependency.fbs.2511',
  'faostat.rl.6690.5110',
  'faostat.sdgb.24027-_T.6121',
  'faostat.gt.6996.723113.source-3050',
  'faostat.gt.6518.723113.source-3050',
  'faostat.lc.6974.5007',
] as const;

const tr = (t: TFunction, key: string, options?: Record<string, unknown>): string =>
  (t as unknown as (k: string, o?: Record<string, unknown>) => string)(key, options);

const trList = (t: TFunction, key: string): string[] => {
  const raw = (t as unknown as (k: string, o?: Record<string, unknown>) => unknown)(key, { returnObjects: true });
  return Array.isArray(raw) ? raw.map(String) : [];
};

function provenanceText(inp: EvaluatedGalleryInput, t: TFunction): string {
  if (inp.provenanceClass === 'faostat') return t('stories.badges.provenance.faostat');
  if (inp.provenanceClass === 'supplementary') {
    return t('stories.badges.provenance.supplementary', { publisher: inp.publisher ?? '—' });
  }
  return t('stories.badges.provenance.derived', { method: inp.methodId ?? 'derived' });
}

function formatObservationValue(obs: Observation | null, series: Series | undefined, lang: 'en' | 'fr', t: TFunction): string {
  if (!obs) return t('gallery.labels.noValue');
  if (obs.status === 'censored') {
    const raw = obs.raw_value ?? '';
    const unit = series?.unit.code ? ` ${series.unit.code}` : '';
    return `${raw}${unit}`.trim();
  }
  if (obs.numeric_value === null) return t('gallery.labels.noValue');
  const digits = series?.display_precision ?? 1;
  const formatted = formatNumber(obs.numeric_value, lang, { digits });
  return series?.unit.code ? `${formatted} ${series.unit.code}` : formatted;
}

function toStorySlot(
  release: LoadedRelease,
  latest: ReadonlyMap<string, LatestValue>,
  seriesId: string,
): StorySeriesSlot {
  const series = release.seriesById.get(seriesId) ?? null;
  const entry = latest.get(seriesId);
  const loadState: StoryLoadState = !entry || entry.status === 'loading' ? 'ready' : entry.status;
  const obs = entry?.status === 'ready' ? entry.observation : null;
  const cleanObs = obs && !isFlagFForecast(obs) ? obs : null;
  const period = cleanObs ? (release.periodById.get(cleanObs.period_id) ?? null) : null;
  const source = cleanObs ? (release.sourceById.get(cleanObs.source_release_id) ?? null) : null;
  return { series, loadState, observation: cleanObs, period, source };
}

interface LiveRowProps {
  label: string;
  obs: Observation | null;
  series: Series | undefined;
  release: LoadedRelease;
  lang: 'en' | 'fr';
  t: TFunction;
  testId?: string;
}

function LiveObsRow({ label, obs, series, release, lang, t, testId }: LiveRowProps) {
  const safeObs = obs && !isFlagFForecast(obs) ? obs : null;
  const period = safeObs ? (release.periodById.get(safeObs.period_id)?.label[lang] ?? safeObs.period_id) : '—';
  const flags =
    safeObs && safeObs.flags.length > 0
      ? t('gallery.labels.flagsLabel', { flags: safeObs.flags.join(', ') })
      : t('gallery.labels.noFlags');
  const valueText = formatObservationValue(safeObs, series, lang, t);
  return (
    <li data-testid={testId}>
      <strong>{label}:</strong> {valueText}
      {safeObs && (
        <span className="catalogue__meta">
          {' '}
          ({t('gallery.labels.periodLabel', { period })} · {flags} ·{' '}
          {t('gallery.labels.sourceLabel', { source: safeObs.source_release_id })})
        </span>
      )}
    </li>
  );
}

export default function ExampleGallery({ release, view, update }: ExampleGalleryProps) {
  const { t, lang } = useLang();
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');

  const releaseId = release.pointer.release_id;
  const sampleGeoId = useMemo(
    () => (view.geography && release.geoById.get(view.geography)?.geo_type === 'country' ? view.geography : pickGalleryGeography(release.geographies)),
    [view.geography, release],
  );
  const sampleGeo = sampleGeoId ? (release.geoById.get(sampleGeoId) ?? null) : null;

  const manifestHasBilateral = useMemo(
    () => (release.manifest.trade ?? []).some((item) => item.item_code === '15' && item.rows > 0),
    [release],
  );

  // Live data hooks (bounded, single area latest file + single wheat trade shard + newest decade ET & QCL shards).
  const latest = useLatestValues(LIVE_SERIES_IDS, sampleGeoId);
  const tradeResult = useTradeRows(manifestHasBilateral ? '15' : null, manifestHasBilateral ? sampleGeoId : null, null);
  const etSeries = useSeries('faostat.et.7020.7271', '2020-01-01');
  const yieldSeries = useSeries('faostat.qcl.56.5412', '2020-01-01');

  const bilateralActive = manifestHasBilateral && tradeResult.status !== 'error';

  const galleryCtx: GalleryContext = useMemo(
    () => ({
      releaseId,
      seriesById: release.seriesById,
      sourceById: release.sourceById,
      derivedBySeriesId: release.derivedBySeriesId,
      geographies: release.geographies,
      periods: release.periods,
      domains: release.domains,
      tradeItems: bilateralActive ? (release.manifest.trade ?? []) : [],
      tradeReporter: bilateralActive ? sampleGeoId : null,
      geography: sampleGeoId,
    }),
    [release, releaseId, bilateralActive, sampleGeoId],
  );

  const evaluatedExamples: readonly EvaluatedGalleryExample[] = useMemo(
    () => GALLERY_EXAMPLES.map((spec) => evaluateGalleryExample(spec, galleryCtx)),
    [galleryCtx],
  );

  const visibleExamples = useMemo(
    () => (kindFilter === 'all' ? evaluatedExamples : evaluatedExamples.filter((e) => e.spec.kind === kindFilter)),
    [evaluatedExamples, kindFilter],
  );

  // Live Example 3 bilateral concentration (concentration() on 0-1 scale, both denominators named).
  const tradeLive = useMemo(() => {
    if (!bilateralActive || !sampleGeoId || tradeResult.status !== 'ready') return null;
    const rows = tradeResult.trade.rows.filter((r) => r.direction === 'import' && r.measure === 'quantity');
    if (rows.length === 0) return null;
    const years = [...new Set(rows.map((r) => r.period_id))].sort();
    const latestYear = years.at(-1);
    if (!latestYear) return null;
    const yearRows = rows.filter((r) => r.period_id === latestYear);
    const partnerValues: PartnerValue[] = yearRows
      .filter((r): r is typeof r & { partner_geo_id: string } => r.partner_geo_id !== null)
      .map((r) => ({
        partner_geo_id: r.partner_geo_id,
        geo_type: release.geoById.get(r.partner_geo_id)?.geo_type ?? 'custom',
        value: r.numeric_value,
      }));
    const tclObs = latest.get('faostat.tcl.15.5610')?.observation ?? null;
    const officialTotal = tclObs && tclObs.period_id === latestYear ? tclObs.numeric_value : null;
    const breakdown = partnerBreakdown(sampleGeoId, partnerValues, officialTotal);
    const conc = tradeConcentration(sampleGeoId, partnerValues, officialTotal);
    const identifiedPairs = partnerValues.filter(
      (p) => (p.geo_type === 'country' || p.geo_type === 'territory') && p.partner_geo_id !== sampleGeoId && p.value !== null && p.value > 0,
    );
    const topAmount = identifiedPairs.reduce((m, p) => Math.max(m, p.value ?? 0), 0);
    const topPartners = topAmount > 0 ? identifiedPairs.filter((p) => p.value === topAmount) : [];
    const sourceReleaseId = yearRows[0]?.source_release_id ?? null;
    return { latestYear, breakdown, conc, topPartners, sourceReleaseId };
  }, [bilateralActive, sampleGeoId, tradeResult, latest, release.geoById]);

  // Live Example 4 emissions comparability block via compareSeries().
  const scopeBlock = useMemo(() => {
    const farmGate = release.seriesById.get('faostat.gt.6996.723113.source-3050');
    const agrifood = release.seriesById.get('faostat.gt.6518.723113.source-3050');
    if (!farmGate || !agrifood) return null;
    return compareSeries(farmGate, agrifood);
  }, [release]);

  // Live Example 5 deterministic Story Preset 1 check.
  const storyLive = useMemo(() => {
    if (!sampleGeo) return null;
    const rows = bilateralActive && tradeResult.status === 'ready' ? tradeResult.trade.rows : [];
    const tmSourceId = rows[0]?.source_release_id ?? null;
    return buildProductionTradeFoodSecurityStory({
      ctx: {
        releaseId,
        seriesById: release.seriesById,
        geoById: release.geoById,
        periodById: release.periodById,
        sourceById: release.sourceById,
      },
      geography: sampleGeo,
      commodity: '15',
      commodityLabel: { en: 'Wheat', fr: 'Blé' },
      cerealProduction: toStorySlot(release, latest, 'faostat.qcl.15.5510'),
      cerealYield: toStorySlot(release, latest, 'faostat.qcl.56.5412'),
      importTotal: toStorySlot(release, latest, 'faostat.tcl.15.5610'),
      fbsImportDependency: toStorySlot(release, latest, 'derived.import_dependency.fbs.2511'),
      pou: toStorySlot(release, latest, 'faostat.fs.210041.6121'),
      fies: toStorySlot(release, latest, 'faostat.fs.210401.6121'),
      bilateral: {
        available: bilateralActive,
        loadState: tradeResult.status === 'error' ? 'error' : 'ready',
        rows,
        source: tmSourceId ? (release.sourceById.get(tmSourceId) ?? null) : null,
      },
    });
  }, [sampleGeo, release, releaseId, latest, bilateralActive, tradeResult]);

  // Live Example 6 D-117 cross-country scatter check via buildScatter().
  const scatterLive = useMemo(() => {
    const xSeries = release.seriesById.get('faostat.et.7020.7271');
    const ySeries = release.seriesById.get('faostat.qcl.56.5412');
    if (!xSeries || !ySeries || !etSeries.observations || !yieldSeries.observations) return null;
    return buildScatter({
      xSeries,
      ySeries,
      xObservations: etSeries.observations,
      yObservations: yieldSeries.observations,
      geographies: release.geoById,
      periods: release.periodById,
      alignment: 'yield_temperature',
    });
  }, [release, etSeries.observations, yieldSeries.observations]);

  const latestLoading = [...latest.values()].some((v) => v.status === 'loading');
  const tradeLoading = manifestHasBilateral && tradeResult.status === 'loading';
  const scatterLoading = etSeries.status === 'loading' || yieldSeries.status === 'loading';
  const busy = latestLoading || tradeLoading || scatterLoading;

  const thematicCount = evaluatedExamples.filter((e) => e.spec.kind === 'thematic').length;
  const crossCount = evaluatedExamples.filter((e) => e.spec.kind === 'cross_theme').length;

  return (
    <section className="gallery" data-testid="gallery-module" aria-busy={busy ? 'true' : 'false'}>
      <header className="gallery__header">
        <h2>{t('gallery.heading')}</h2>
        <p className="catalogue__meta">{t('gallery.intro')}</p>
        <p className="catalogue__meta" data-testid="gallery-pinned-release">
          <strong>{t('gallery.pinnedRelease', { releaseId })}</strong>{' '}
          <a
            href={serialiseHash({
              ...view,
              module: 'build',
              release: releaseId,
              catalogue: null,
              catalogueSeries: null,
            })}
            data-testid="gallery-open-build"
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              update({ module: 'build', release: releaseId, catalogue: null, catalogueSeries: null }, 'push');
            }}
          >
            {t('catalogue.links.openBuild')}
          </a>
        </p>
      </header>

      <div className="catalogue__tabs" role="group" aria-label={t('gallery.filterLabel')}>
        <button
          type="button"
          className="catalogue__tab"
          aria-pressed={kindFilter === 'all'}
          data-testid="gallery-filter-all"
          onClick={() => setKindFilter('all')}
        >
          {t('gallery.filterAll', { count: evaluatedExamples.length })}
        </button>
        <button
          type="button"
          className="catalogue__tab"
          aria-pressed={kindFilter === 'thematic'}
          data-testid="gallery-filter-thematic"
          onClick={() => setKindFilter('thematic')}
        >
          {t('gallery.filterThematic', { count: thematicCount })}
        </button>
        <button
          type="button"
          className="catalogue__tab"
          aria-pressed={kindFilter === 'cross_theme'}
          data-testid="gallery-filter-cross-theme"
          onClick={() => setKindFilter('cross_theme')}
        >
          {t('gallery.filterCrossTheme', { count: crossCount })}
        </button>
      </div>

      <div className="gallery__list" data-testid="gallery-list">
        {visibleExamples.map((ex) => {
          const id = ex.spec.id;
          const steps = trList(t, `gallery.examples.${id}.steps`);
          const limitations = trList(t, `gallery.examples.${id}.limitations`);
          const tmAvailabilityLabel = ex.bilateralDomain && ex.bilateralDomain.availability !== 'unknown'
            ? tr(t, `catalogue.availability.${ex.bilateralDomain.availability}`)
            : tr(t, 'catalogue.availability.restricted_or_pending');

          return (
            <article key={id} className="catalogue__card gallery__card" data-testid={`gallery-example-${id}`} data-status={ex.status}>
              <header className="gallery__card-header">
                <h3 className="catalogue__card-title">{tr(t, `gallery.examples.${id}.title`)}</h3>
                <div className="catalogue__badges">
                  <span className="catalogue__badge" data-testid={`gallery-kind-${id}`}>
                    {tr(t, `gallery.kinds.${ex.spec.kind}`)}
                  </span>
                  <span
                    className={`catalogue__badge ${
                      ex.status === 'ready'
                        ? 'catalogue__badge--in'
                        : ex.status === 'partial_bilateral_absent'
                          ? 'catalogue__badge--restricted'
                          : 'catalogue__badge--experimental'
                    }`}
                    data-testid={`gallery-status-${id}`}
                  >
                    {tr(t, `gallery.status.${ex.status}`)}
                  </span>
                </div>
              </header>

              <dl className="catalogue__dl">
                <dt>{t('gallery.labels.question')}</dt>
                <dd data-testid={`gallery-question-${id}`}>{tr(t, `gallery.examples.${id}.question`)}</dd>

                <dt>{t('gallery.labels.domains')}</dt>
                <dd>
                  <ul className="gallery__inline-list" data-testid={`gallery-domains-${id}`}>
                    {ex.domains.map((d) => (
                      <li key={d.code}>
                        <code className="catalogue__code">{d.code}</code> ({d.name}) —{' '}
                        <span className="catalogue__badge">
                          {d.availability === 'unknown'
                            ? d.availability
                            : tr(t, `catalogue.availability.${d.availability}`)}
                        </span>
                        {d.officialUrl && (
                          <>
                            {' '}
                            <a href={d.officialUrl} rel="noopener noreferrer">
                              {t('catalogue.domainMeta.officialLink')}
                            </a>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </dd>

                <dt>{t('gallery.labels.inputs')}</dt>
                <dd>
                  <ul className="gallery__inline-list" data-testid={`gallery-inputs-${id}`}>
                    {ex.inputs.map((inp) => (
                      <li key={inp.spec.seriesId} data-series-id={inp.spec.seriesId}>
                        <strong>{tr(t, `gallery.inputRoles.${inp.spec.roleKey}`)}:</strong>{' '}
                        {inp.series ? (
                          <a
                            href={serialiseHash({ ...view, module: 'catalogue', catalogueSeries: inp.spec.seriesId, catalogue: null })}
                            onClick={(e) => {
                              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                              e.preventDefault();
                              update({ module: 'catalogue', catalogueSeries: inp.spec.seriesId, catalogue: null }, 'push');
                            }}
                          >
                            {inp.series.label[lang]} (<code className="catalogue__code">{inp.spec.seriesId}</code>)
                          </a>
                        ) : (
                          <>
                            <code className="catalogue__code">{inp.spec.seriesId}</code>{' '}
                            <span className="catalogue__badge catalogue__badge--experimental">
                              {t('gallery.labels.missingSeries')}
                            </span>
                          </>
                        )}{' '}
                        <span className="catalogue__badge" data-testid={`gallery-prov-${inp.spec.seriesId}`}>
                          {provenanceText(inp, t)}
                        </span>
                        {inp.experimental && (
                          <>
                            {' '}
                            <span className="catalogue__badge catalogue__badge--experimental">
                              {t('stories.badges.experimental')}
                            </span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </dd>

                <dt>{t('gallery.labels.steps')}</dt>
                <dd>
                  <ol className="gallery__steps">
                    {steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </dd>

                <dt>{t('gallery.labels.formula')}</dt>
                <dd data-testid={`gallery-formula-${id}`}>{tr(t, `gallery.examples.${id}.formula`)}</dd>

                <dt>{t('gallery.labels.limitations')}</dt>
                <dd>
                  <ul className="gallery__steps">
                    {limitations.map((lim, idx) => (
                      <li key={idx}>{lim}</li>
                    ))}
                  </ul>
                </dd>
              </dl>

              {/* Bilateral-absent explicit availability notice: a withheld state (L-02; owner action 12, D-123) */}
              {ex.spec.usesBilateralTrade && !ex.bilateralAvailable && (
                <StateMessage kind="withheld" role="note" title={t('gallery.labels.bilateralAbsentTitle')} data-testid={`gallery-bilateral-absent-${id}`}>
                  <p>{t('gallery.labels.bilateralAbsentBody', { availability: tmAvailabilityLabel })}</p>
                  <p>
                    <a href={licenceHref('TM')}>{t('withheld.licenceLink')}</a>
                  </p>
                </StateMessage>
              )}

              {ex.spec.usesBilateralTrade && ex.bilateralAvailable && (
                <p className="catalogue__meta" data-testid={`gallery-bilateral-local-${id}`}>
                  {t('gallery.labels.bilateralLocalNote', { availability: tmAvailabilityLabel })}
                </p>
              )}

              {/* Live computed preview strictly from the loaded release */}
              <div className="gallery__live" data-testid={`gallery-live-${id}`}>
                <h4>{t('gallery.labels.livePreview')}</h4>
                {busy ? (
                  <p className="catalogue__meta">{t('gallery.labels.loadingLive')}</p>
                ) : (
                  <ul className="gallery__inline-list">
                    {id === 'production-and-yield' && (
                      <>
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('faostat.qcl.56.5412')?.label[lang] ?? ''}`}
                          obs={latest.get('faostat.qcl.56.5412')?.observation ?? null}
                          series={release.seriesById.get('faostat.qcl.56.5412')}
                          release={release}
                          lang={lang}
                          t={t}
                          testId="gallery-live-yield"
                        />
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('derived.share_of_world.qcl.56.5510')?.label[lang] ?? ''}`}
                          obs={latest.get('derived.share_of_world.qcl.56.5510')?.observation ?? null}
                          series={release.seriesById.get('derived.share_of_world.qcl.56.5510')}
                          release={release}
                          lang={lang}
                          t={t}
                        />
                      </>
                    )}

                    {id === 'food-security-diet-affordability' && (
                      <>
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('faostat.fs.210041.6121')?.label[lang] ?? ''}`}
                          obs={latest.get('faostat.fs.210041.6121')?.observation ?? null}
                          series={release.seriesById.get('faostat.fs.210041.6121')}
                          release={release}
                          lang={lang}
                          t={t}
                          testId="gallery-live-pou"
                        />
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('faostat.cahd.70040.6226')?.label[lang] ?? ''}`}
                          obs={latest.get('faostat.cahd.70040.6226')?.observation ?? null}
                          series={release.seriesById.get('faostat.cahd.70040.6226')}
                          release={release}
                          lang={lang}
                          t={t}
                          testId="gallery-live-cahd"
                        />
                      </>
                    )}

                    {id === 'bilateral-trade-supplier-concentration' && (
                      <>
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('faostat.tcl.15.5610')?.label[lang] ?? ''}`}
                          obs={latest.get('faostat.tcl.15.5610')?.observation ?? null}
                          series={release.seriesById.get('faostat.tcl.15.5610')}
                          release={release}
                          lang={lang}
                          t={t}
                          testId="gallery-live-tcl"
                        />
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('derived.import_dependency.fbs.2511')?.label[lang] ?? ''}`}
                          obs={latest.get('derived.import_dependency.fbs.2511')?.observation ?? null}
                          series={release.seriesById.get('derived.import_dependency.fbs.2511')}
                          release={release}
                          lang={lang}
                          t={t}
                          testId="gallery-live-fbs"
                        />
                        {tradeLive && (
                          <>
                            <li data-testid="gallery-live-hhi">
                              {tradeLive.conc.withheld === null && tradeLive.conc.hhi !== null
                                ? t('gallery.labels.hhiLine', {
                                    hhi: formatNumber(tradeLive.conc.hhi, lang, { digits: 3 }),
                                    coverage: formatNumber(tradeLive.breakdown.coverage ?? 0, lang, { digits: 1 }),
                                    partners: tradeLive.breakdown.identifiedPartners,
                                  })
                                : t('gallery.labels.hhiWithheld', {
                                    coverage:
                                      tradeLive.breakdown.coverage !== null
                                        ? formatNumber(tradeLive.breakdown.coverage, lang, { digits: 1 })
                                        : '—',
                                  })}
                              {tradeLive.sourceReleaseId && (
                                <span className="catalogue__meta">
                                  {' '}
                                  ({t('gallery.labels.periodLabel', { period: tradeLive.latestYear })} ·{' '}
                                  {t('gallery.labels.sourceLabel', { source: tradeLive.sourceReleaseId })})
                                </span>
                              )}
                            </li>
                            {tradeLive.topPartners.length > 0 && (
                              <li data-testid="gallery-live-top-partner">
                                {(() => {
                                  const first = tradeLive.topPartners[0];
                                  const amt = first?.value ?? 0;
                                  const identSum = tradeLive.breakdown.identified ?? 0;
                                  const shareObs = identSum > 0 ? (amt / identSum) * 100 : 0;
                                  const repTotal = tradeLive.breakdown.total;
                                  const shareTot = repTotal !== null && repTotal > 0 ? (amt / repTotal) * 100 : null;
                                  const names = tradeLive.topPartners.map(
                                    (p) => release.geoById.get(p.partner_geo_id)?.label[lang] ?? p.partner_geo_id,
                                  );
                                  return tradeLive.topPartners.length > 1
                                    ? t('gallery.labels.topPartnerTiedLine', {
                                        areas: names.join(', '),
                                        year: tradeLive.latestYear,
                                        shareObserved: formatNumber(shareObs, lang, { digits: 1 }),
                                        shareTotal: shareTot !== null ? formatNumber(shareTot, lang, { digits: 1 }) : '—',
                                      })
                                    : t('gallery.labels.topPartnerLine', {
                                        area: names[0] ?? '',
                                        year: tradeLive.latestYear,
                                        shareObserved: formatNumber(shareObs, lang, { digits: 1 }),
                                        shareTotal: shareTot !== null ? formatNumber(shareTot, lang, { digits: 1 }) : '—',
                                      });
                                })()}
                              </li>
                            )}
                          </>
                        )}
                      </>
                    )}

                    {id === 'environmental-comparison' && (
                      <>
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('faostat.sdgb.24027-_T.6121')?.label[lang] ?? ''}`}
                          obs={latest.get('faostat.sdgb.24027-_T.6121')?.observation ?? null}
                          series={release.seriesById.get('faostat.sdgb.24027-_T.6121')}
                          release={release}
                          lang={lang}
                          t={t}
                          testId="gallery-live-water"
                        />
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('faostat.gt.6518.723113.source-3050')?.label[lang] ?? ''}`}
                          obs={latest.get('faostat.gt.6518.723113.source-3050')?.observation ?? null}
                          series={release.seriesById.get('faostat.gt.6518.723113.source-3050')}
                          release={release}
                          lang={lang}
                          t={t}
                        />
                        {scopeBlock && scopeBlock.kind === 'blocked' && (
                          <li data-testid="gallery-live-scope-block">
                            {t('gallery.labels.scopeBlockedLive', { reason: scopeBlock.reason })}
                          </li>
                        )}
                      </>
                    )}

                    {id === 'cereal-production-trade-food-security' && (
                      <>
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('faostat.qcl.15.5510')?.label[lang] ?? ''}`}
                          obs={latest.get('faostat.qcl.15.5510')?.observation ?? null}
                          series={release.seriesById.get('faostat.qcl.15.5510')}
                          release={release}
                          lang={lang}
                          t={t}
                        />
                        <LiveObsRow
                          label={`${sampleGeo?.label[lang] ?? ''} — ${release.seriesById.get('faostat.fs.210041.6121')?.label[lang] ?? ''}`}
                          obs={latest.get('faostat.fs.210041.6121')?.observation ?? null}
                          series={release.seriesById.get('faostat.fs.210041.6121')}
                          release={release}
                          lang={lang}
                          t={t}
                        />
                        {storyLive && sampleGeo && (
                          <li data-testid="gallery-live-story">
                            {t('gallery.labels.storyReadyLive', {
                              area: sampleGeo.label[lang],
                              count: storyLive.statements.length,
                            })}
                          </li>
                        )}
                      </>
                    )}

                    {id === 'temperature-anomaly-crop-yield' && (
                      <>
                        {ex.d117Audit?.strictRejectedReason && (
                          <li data-testid="gallery-live-d117-strict">
                            {t('gallery.labels.d117StrictRefused', { reason: ex.d117Audit.strictRejectedReason })}
                          </li>
                        )}
                        {scatterLive && scatterLive.kind === 'ready' && (
                          <>
                            <li data-testid="gallery-live-d117-scatter">
                              {t('gallery.labels.d117ScatterLive', {
                                yieldPeriod: scatterLive.period.yPeriod.label[lang],
                                tempPeriod: scatterLive.period.xPeriod.label[lang],
                                n: scatterLive.stats.n,
                                excluded: scatterLive.excluded.length,
                              })}
                            </li>
                            <li>
                              {scatterLive.stats.pearson !== null && scatterLive.stats.spearman !== null
                                ? t('gallery.labels.d117CorrelationShown', {
                                    pearson: formatNumber(scatterLive.stats.pearson, lang, { digits: 2 }),
                                    spearman: formatNumber(scatterLive.stats.spearman, lang, { digits: 2 }),
                                  })
                                : t('gallery.labels.d117CorrelationWithheld', { n: scatterLive.stats.n })}
                            </li>
                          </>
                        )}
                      </>
                    )}
                  </ul>
                )}
              </div>

              <div className="catalogue__links">
                {ex.targetHash && ex.targetState ? (
                  <a
                    href={ex.targetHash}
                    className="catalogue__btn"
                    data-testid={`gallery-open-${id}`}
                    onClick={(e) => {
                      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      update(ex.targetState ?? {}, 'push');
                    }}
                  >
                    {t('gallery.labels.openView', { releaseId })}
                  </a>
                ) : (
                  <p className="catalogue__reason" role="status" data-testid={`gallery-blocked-${id}`}>
                    {t('gallery.labels.blockedNotice', {
                      details: [
                        ex.missingSeriesIds.length > 0
                          ? t('gallery.labels.blockedMissingList', { list: ex.missingSeriesIds.join(', ') })
                          : null,
                        ex.blockedDomains.length > 0
                          ? t('gallery.labels.blockedDomainsList', {
                              list: ex.blockedDomains.map((d) => d.code).join(', '),
                            })
                          : null,
                      ]
                        .filter(Boolean)
                        .join('; '),
                    })}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
