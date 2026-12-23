// The map-first home (UX-06, D-150): the release's cereal production series on the map, for the latest
// period that is well covered (`latestWellCoveredPeriod`, D-153), with its legend and the selected area's
// value in the side panel. The series is the one the cereals headline names; the period comes from the
// release's own data, never from a year written here. Where the release lacks the series or a well covered
// period, the map says so and shows nothing else in its place. Low-bandwidth mode starts on the simple map,
// so MapLibre is fetched only when the reader asks for it, and the older shards are never fetched here.
import { type ReactNode, useCallback, useMemo } from 'react';
import { type BoundaryFeature, areaCountsByPeriod, GOOD_COVERAGE_SHARE, latestWellCoveredPeriod, lowBandwidthOn, type ViewState } from '@/core';
import { type LoadedRelease, useGeometry, useSeries } from '@/data';
import { classColours, divergingColours, GeoMap, Legend, MAX_CLASSES, useColourScheme } from '@/geo';
import { compareNames, formatNumber, formatObservationValue, formatPercent, useLang } from '@/i18n';
import { coverage, isAreaType, mapClasses, mapFills, periodsWithValues, rangeLabels, releaseFixedClasses, saveDataRequested, shownObservations, Skeleton, StateMessage, unmappedAreas } from '@/ui';

interface Props {
  release: LoadedRelease;
  seriesId: string;
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
  /** The panel beside (or under) the map, filled by the caller; it holds this component's legend and area card. */
  panel: (parts: { legend: ReactNode; area: ReactNode; notes: ReactNode }) => ReactNode;
}

export default function HomeMap({ release, seriesId, view, update, panel }: Props) {
  const { t, lang } = useLang();
  const scheme = useColourScheme();
  const series = release.seriesById.get(seriesId);
  const lite = lowBandwidthOn(view, saveDataRequested());
  const geometryResult = useGeometry(series !== undefined);
  // Only the newest shard is read: the older ones are held back for good (the map needs one period).
  const data = useSeries(series ? seriesId : null, undefined, undefined, { newestFirst: true, holdOlder: true });
  const observations = data.observations;
  const geoById = release.geoById;

  const found = useMemo(() => {
    if (!series || !observations) return null;
    const periods = periodsWithValues(observations, geoById, release.periodById);
    const counts = areaCountsByPeriod(observations, (id) => isAreaType(geoById.get(id)));
    const period = latestWellCoveredPeriod(periods, counts);
    return { period, shown: period ? shownObservations(observations, period.period_id, series, release.periodById) : [] };
  }, [series, observations, geoById, release]);

  const releasedClasses = useMemo(() => (series ? releaseFixedClasses(series, MAX_CLASSES) : null), [series]);
  const classes = useMemo(
    () => (found && series ? (releasedClasses ?? mapClasses(observations ?? [], found.shown, 'quantile', geoById, MAX_CLASSES)) : null),
    [found, series, releasedClasses, observations, geoById],
  );
  const fills = useMemo(() => (found && classes ? mapFills(found.shown, classes, geoById) : new Map()), [found, classes, geoById]);
  const colours = useMemo(() => (classes ? (classes.diverging ? divergingColours(classes.count, scheme) : classColours(classes.count, scheme)) : []), [classes, scheme]);
  const byGeo = useMemo(() => new Map((found?.shown ?? []).map((o) => [o.geo_id, o])), [found]);
  const geometry = geometryResult.status === 'ready' ? geometryResult.geometry : null;

  const describe = useCallback(
    (f: BoundaryFeature): string => {
      const { geo_id: geoId, treatment, name } = f.properties;
      const geoName = (geoId ? geoById.get(geoId)?.label[lang] : undefined) ?? name?.[lang] ?? t('map.unnamed');
      if (treatment === 'disputed_no_value') return t('map.tooltip.disputed', { name: geoName });
      const o = geoId ? byGeo.get(geoId) : undefined;
      if (!o || !series) return t('map.tooltip.noData', { name: geoName });
      return t('map.tooltip.value', { name: geoName, value: formatObservationValue(o, lang, series.unit.code, { digits: series.display_precision }) });
    },
    [geoById, byGeo, lang, t, series],
  );

  if (!series) {
    return (
      <>
        <div className="home__stage" data-testid="home-map-section">
          <StateMessage kind="empty" data-testid="home-map-empty" role="status">
            {t('overview.home.noSeries')}
          </StateMessage>
        </div>
        {panel({ legend: null, area: null, notes: null })}
      </>
    );
  }
  const failed = data.status === 'error' || geometryResult.status === 'error';
  if (failed) {
    return (
      <>
        <div className="home__stage" data-testid="home-map-section">
          <StateMessage kind="error" data-testid="home-map-error" role="status">
            {t('data.errors.invalid')}
          </StateMessage>
        </div>
        {panel({ legend: null, area: null, notes: null })}
      </>
    );
  }
  if (!found || !geometry || !classes) {
    return (
      <>
        <div className="home__stage home__stage--loading" data-testid="home-map-section" aria-busy="true">
          <p role="status">{t('overview.home.loading')}</p>
          <Skeleton lines={6} />
        </div>
        {panel({ legend: <div className="home__panel-reserve" aria-hidden="true" />, area: null, notes: null })}
      </>
    );
  }
  if (!found.period) {
    return (
      <>
        <div className="home__stage" data-testid="home-map-section">
          <StateMessage kind="empty" data-testid="home-map-empty" role="status">
            {t('overview.home.noPeriod')}
          </StateMessage>
        </div>
        {panel({ legend: null, area: null, notes: null })}
      </>
    );
  }

  const { period, shown } = found;
  const seriesLabel = series.label[lang];
  const periodLabel = period.label[lang];
  const unit = series.unit.label[lang];
  const cmp = compareNames(lang);
  const cover = coverage(observations ?? [], shown, geoById);
  const unmapped = unmappedAreas(shown, geometry.mapped, geoById);
  const legendClasses = rangeLabels(classes, lang, t).map((l, i) => ({ label: l, colour: colours[i] as string }));
  const hasReported = [...fills.values()].some((f) => f.kind === 'reported');
  const selected = view.geography;
  const selectedObs = selected ? byGeo.get(selected) : undefined;
  const selectedName = selected ? (geoById.get(selected)?.label[lang] ?? selected) : null;

  const legend = (
    <>
      <Legend title={unit} classes={legendClasses} scheme={scheme} noData={t('map.noData')} reported={hasReported ? t('map.reported') : null} notes={[]} />
      <p className="indicator__coverage" data-testid="home-coverage">
        {t('indicator.coverage.numericLoaded', { n: formatNumber(cover.numeric, lang), covered: formatNumber(cover.covered, lang) })}
      </p>
      {unmapped.length > 0 && (
        <p data-testid="unmapped">
          {t('indicator.unmapped', {
            names: unmapped
              .map((g) => g.label[lang])
              .sort(cmp)
              .join(', '),
          })}
        </p>
      )}
    </>
  );
  const area = (
    <section className="home__area" aria-labelledby="home-area-heading" data-testid="home-area">
      <h3 id="home-area-heading">{t('indicator.areaCard.heading')}</h3>
      {selectedName ? (
        <>
          <p>
            <strong>{selectedName}</strong>
          </p>
          <p data-testid="home-area-value">{selectedObs ? formatObservationValue(selectedObs, lang, series.unit.code, { digits: series.display_precision }) : t('overview.home.noAreaValue')}</p>
          <p>
            <button
              type="button"
              className="link-button"
              data-testid="home-open-map"
              onClick={() => update({ module: 'agriculture', indicator: series.series_id, period: period.period_id, geography: selected, changeFrom: null })}
            >
              {t('overview.home.openMap')}
            </button>
          </p>
        </>
      ) : (
        <p>{t('overview.home.noSelection')}</p>
      )}
    </section>
  );

  const notes = (
    <>
      <p className="indicator__note" data-testid="home-map-note">
        {t('overview.home.mapNote', { share: formatPercent(GOOD_COVERAGE_SHARE * 100, lang, { fixed: 0 }) })}
      </p>
      <div className="geo-credits">
        <p>{t('map.boundaries', { attribution: geometry.record.attribution[lang] })}</p>
        <p data-testid="boundary-disclaimer">{geometry.record.disclaimer[lang]}</p>
      </div>
    </>
  );

  return (
    <>
      <section className="home__stage" aria-labelledby="home-map-heading" data-testid="home-map-section">
        <h2 id="home-map-heading">{t('overview.home.mapHeading', { series: seriesLabel, period: periodLabel })}</h2>
        <GeoMap
          collection={geometry.collection}
          fills={fills}
          colours={colours}
          scheme={scheme}
          startSimple={lite}
          selected={selected}
          onSelect={(geoId) => update({ geography: geoId }, 'replace')}
          describe={describe}
          label={t('overview.home.mapLabel', { series: seriesLabel, period: periodLabel })}
        />
      </section>
      {panel({ legend, area, notes })}
    </>
  );
}
