// Agriculture module (R-MOD-01, P-AG-01): a choropleth of one crop or livestock series for one year,
// with its legend, a table of the same values, the trend of a selected area, and exports. The view
// state comes from the shell as props (decision D-18); this module never imports src/app.
import { type ChangeEvent, useCallback, useMemo, useState } from 'react';
import {
  type BoundaryFeature,
  type Geography,
  hasNumber,
  type Observation,
  type Series,
  type ViewState,
} from '@/core';
import { type LoadedGeometry, type LoadedRelease, useGeometry, useReleaseState, useSeries } from '@/data';
import { classColours, GeoMap, Legend, type LegendClass, MAX_CLASSES, useColourScheme } from '@/geo';
import {
  compareNames,
  DEVELOPER_NAME,
  formatCompact,
  formatNumber,
  formatObservationValue,
  LANGS,
  type Lang,
  useLang,
} from '@/i18n';
import { downloadText, TrendChart, type TrendPoint } from '@/ui';
import { csvFor, exportFileName, metadata } from './exports';
import './agriculture.css';
import {
  agricultureSeries,
  type AreaFilter,
  chooseSeries,
  choosePeriod,
  type Classes,
  derivedMethod,
  mapClasses,
  mapFills,
  periodsWithValues,
  tableRows,
  trend,
  unmappedAreas,
} from './model';

export interface AgricultureProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function AgricultureModule({ view, update }: AgricultureProps) {
  const { release } = useReleaseState();
  if (!release) return null; // the shell reports loading and errors
  return <Agriculture release={release} view={view} update={update} />;
}

function Agriculture({ release, view, update }: AgricultureProps & { release: LoadedRelease }) {
  const { t, lang } = useLang();
  const available = useMemo(() => agricultureSeries(release.series), [release]);
  const series = chooseSeries(view.indicator, available);
  const sorted = useMemo(() => {
    const cmp = compareNames(lang);
    return [...available].sort((a, b) => cmp(a.label[lang], b.label[lang]));
  }, [available, lang]);

  if (!series) return <p data-testid="agriculture-empty">{t('agriculture.noSeries')}</p>;
  return (
    <div className="agriculture" data-testid="agriculture">
      <p>{t('agriculture.intro')}</p>
      <SeriesView key={series.series_id} release={release} series={series} options={sorted} view={view} update={update} />
    </div>
  );
}

const unitOf = (s: Series, lang: Lang) => s.unit.label[lang];

function methodName(series: Series, t: ReturnType<typeof useLang>['t']): string {
  const method = derivedMethod(series);
  return method ? t(`agriculture.methods.${method}`) : (series.derived_method_id ?? '');
}

function rangeLabels(classes: Classes, lang: Lang, t: ReturnType<typeof useLang>['t']): string[] {
  const f = (n: number | null) => formatNumber(n, lang);
  const { breaks, count, min, max } = classes;
  if (count === 0) return [];
  if (count === 1) return [t('map.range.single', { from: f(min), to: f(max) })];
  return Array.from({ length: count }, (_, i) => {
    if (i === 0) return t('map.range.first', { to: f(breaks[0] ?? null) });
    if (i === count - 1) return t('map.range.last', { from: f(breaks[i - 1] ?? null) });
    return t('map.range.middle', { from: f(breaks[i - 1] ?? null), to: f(breaks[i] ?? null) });
  });
}

interface SeriesViewProps extends AgricultureProps {
  release: LoadedRelease;
  series: Series;
  options: Series[];
}

function SeriesView({ release, series, options, view, update }: SeriesViewProps) {
  const { t, lang, fixedT } = useLang();
  const scheme = useColourScheme();
  const geometryResult = useGeometry();
  // The fixed scale takes its classes from every year, so its map waits for every shard; colouring
  // from the newest shard alone would show colours that change once the rest arrives. The quantile
  // scale needs only the shown year: there the newest shard comes first, and the older decades only
  // once the boundaries are in (R-PERF, time to a usable map).
  const needsAll = view.scale === 'fixed';
  const boundariesPending = geometryResult.status === 'loading' || geometryResult.status === 'idle';
  const data = useSeries(series.series_id, undefined, undefined, { newestFirst: !needsAll, holdOlder: !needsAll && boundariesPending });
  const complete = data.status === 'ready';
  const geometry = geometryResult.status === 'ready' ? geometryResult.geometry : null;
  const observations = data.observations;

  const periods = useMemo(
    () => (observations ? periodsWithValues(observations, release.geoById, release.periodById) : []),
    [observations, release],
  );
  // Until every shard is in, the latest year is known only once the newest shard has values, and a
  // year asked for in the link may still be on its way: wait rather than report it unavailable.
  const waiting = !complete && (needsAll || periods.length === 0 || (view.period !== null && !periods.some((p) => p.period_id === view.period)));
  const { period, unavailable } = waiting ? { period: null, unavailable: null } : choosePeriod(view.period, periods);
  const periodLabel = period?.label[lang] ?? '';
  const seriesLabel = series.label[lang];
  const unit = unitOf(series, lang);

  const onSeries = (e: ChangeEvent<HTMLSelectElement>) => update({ indicator: e.target.value });
  const onPeriod = (e: ChangeEvent<HTMLSelectElement>) => update({ period: e.target.value || null });

  return (
    <>
      <form className="agriculture__controls" aria-label={t('agriculture.controlsLabel')} onSubmit={(e) => e.preventDefault()}>
        <label>
          {t('agriculture.seriesLabel')}{' '}
          <select value={series.series_id} onChange={onSeries} data-testid="series-select">
            {options.map((s) => (
              <option key={s.series_id} value={s.series_id}>
                {s.provenance_class === 'derived' ? t('agriculture.derivedOption', { label: s.label[lang] }) : s.label[lang]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('agriculture.yearLabel')}{' '}
          <select value={view.period && period?.period_id === view.period ? view.period : ''} onChange={onPeriod} data-testid="period-select" disabled={periods.length === 0}>
            {periods[0] && <option value="">{t('agriculture.latest', { period: periods[0].label[lang] })}</option>}
            {periods.map((p) => (
              <option key={p.period_id} value={p.period_id}>
                {p.label[lang]}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="agriculture__scale">
          <legend>{t('agriculture.scaleLabel')}</legend>
          {(['fixed', 'quantile'] as const).map((s) => (
            <label key={s}>
              <input type="radio" name="scale" value={s} checked={view.scale === s} onChange={() => update({ scale: s }, 'replace')} />{' '}
              {t(`agriculture.scale.${s}`)}
            </label>
          ))}
        </fieldset>
      </form>

      <p className="agriculture__provenance" data-testid="series-provenance">
        {series.provenance_class === 'derived'
          ? t('agriculture.provenance.derived', { method: methodName(series, t) })
          : t(`agriculture.provenance.${series.provenance_class}`)}
      </p>
      {series.provenance_class === 'derived' && (
        <p className="agriculture__definition" data-testid="series-definition">
          {series.definition[lang]}
        </p>
      )}

      {unavailable && period && (
        <p role="status" data-testid="period-unavailable">
          {t('agriculture.periodUnavailable', { period: unavailable, shown: periodLabel })}
        </p>
      )}

      {data.status === 'error' && <p role="status">{t(`data.errors.${data.error}`)}</p>}
      {(data.status === 'loading' || data.status === 'idle' || (data.status === 'partial' && waiting)) && <p role="status">{t('agriculture.loading')}</p>}
      {data.status === 'partial' && !waiting && (
        <p role="status" data-testid="loading-earlier">
          {t('agriculture.loadingEarlier')}
        </p>
      )}
      {complete && observations && !period && <p data-testid="no-values">{t('agriculture.noValues')}</p>}

      {observations && period && (
        <>
          <MapSection
            release={release}
            series={series}
            observations={observations}
            period={period.period_id}
            heading={t('agriculture.mapHeading', { series: seriesLabel, period: periodLabel })}
            label={t('agriculture.mapLabel', { series: seriesLabel, period: periodLabel })}
            geometry={geometry}
            geometryError={geometryResult.status === 'error' ? geometryResult.error : null}
            scheme={scheme}
            view={view}
            update={update}
          />
          {view.geography && release.geoById.has(view.geography) && (
            <TrendSection
              release={release}
              series={series}
              observations={observations}
              complete={complete}
              geography={release.geoById.get(view.geography) as Geography}
              scheme={scheme}
              onClear={() => update({ geography: null })}
            />
          )}
          <TableSection
            release={release}
            series={series}
            observations={observations}
            period={period.period_id}
            periodLabel={periodLabel}
            unit={unit}
            onSelect={(geoId) => update({ geography: geoId })}
          />
          <section aria-labelledby="ag-downloads" className="agriculture__downloads">
            <h2 id="ag-downloads">{t('agriculture.downloads')}</h2>
            <p>{t('agriculture.downloadNote')}</p>
            <div className="agriculture__buttons">
              <button
                type="button"
                data-testid="download-year"
                onClick={() =>
                  downloadText(
                    exportFileName(release, series, period.period_id, 'csv'),
                    csvFor(observations.filter((o) => o.period_id === period.period_id), series, release, lang),
                    'text/csv;charset=utf-8',
                  )
                }
              >
                {t('agriculture.downloadYear')}
              </button>
              <button
                type="button"
                data-testid="download-series"
                disabled={!complete}
                onClick={() => downloadText(exportFileName(release, series, 'all', 'csv'), csvFor(observations, series, release, lang), 'text/csv;charset=utf-8')}
              >
                {t('agriculture.downloadSeries')}
              </button>
              <button
                type="button"
                data-testid="download-metadata"
                disabled={!complete}
                onClick={() => {
                  const disclaimer = Object.fromEntries(LANGS.map((l) => [l, fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })])) as {
                    en: string;
                    fr: string;
                  };
                  const meta = metadata({ release, series, observations, period, geometry, disclaimer, exportedAt: new Date().toISOString() });
                  downloadText(exportFileName(release, series, 'metadata', 'json'), `${JSON.stringify(meta, null, 2)}\n`, 'application/json');
                }}
              >
                {t('agriculture.downloadMetadata')}
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}

interface MapSectionProps extends AgricultureProps {
  release: LoadedRelease;
  series: Series;
  observations: Observation[];
  period: string;
  heading: string;
  label: string;
  geometry: LoadedGeometry | null;
  geometryError: string | null;
  scheme: 'light' | 'dark';
}

function MapSection(props: MapSectionProps) {
  const { release, series, observations, period, heading, label, geometry, geometryError, scheme, view, update } = props;
  const { t, lang } = useLang();
  const classes = useMemo(() => mapClasses(observations, period, view.scale, release.geoById, MAX_CLASSES), [observations, period, view.scale, release]);
  const fills = useMemo(() => mapFills(observations, period, classes, release.geoById), [observations, period, classes, release]);
  const colours = useMemo(() => classColours(classes.count, scheme), [classes.count, scheme]);
  const byGeo = useMemo(() => new Map(observations.filter((o) => o.period_id === period).map((o) => [o.geo_id, o])), [observations, period]);
  const unit = series.unit.code;

  const describe = useCallback(
    (f: BoundaryFeature): string => {
      const { geo_id: geoId, treatment, name } = f.properties;
      const geoName = (geoId ? release.geoById.get(geoId)?.label[lang] : undefined) ?? name?.[lang] ?? t('map.unnamed');
      if (treatment === 'disputed_no_value') return t('map.tooltip.disputed', { name: geoName });
      const o = geoId ? byGeo.get(geoId) : undefined;
      if (!o) return t('map.tooltip.noData', { name: geoName });
      return t('map.tooltip.value', { name: geoName, value: formatObservationValue(o, lang, unit, { digits: series.display_precision }) });
    },
    [release, byGeo, lang, t, unit, series.display_precision],
  );

  const legendClasses: LegendClass[] = rangeLabels(classes, lang, t).map((l, i) => ({ label: l, colour: colours[i] as string }));
  const hasReported = [...fills.values()].some((f) => f.kind === 'reported');
  const hasDisputed = geometry?.collection.features.some((f) => f.properties.treatment === 'disputed_no_value') ?? false;
  const unmapped = geometry ? unmappedAreas(observations, period, geometry.mapped, release.geoById) : [];
  const cmp = compareNames(lang);

  return (
    <section aria-labelledby="ag-map" className="agriculture__map">
      <h2 id="ag-map">{heading}</h2>
      {geometryError && <p role="status">{t(`data.errors.${geometryError as 'invalid'}`)}</p>}
      {geometry && (
        <>
          <GeoMap
            collection={geometry.collection}
            fills={fills}
            colours={colours}
            scheme={scheme}
            selected={view.geography}
            onSelect={(geoId) => update({ geography: geoId })}
            describe={describe}
            label={label}
          />
          <Legend
            title={series.unit.label[lang]}
            classes={legendClasses}
            scheme={scheme}
            noData={t('map.noData')}
            reported={hasReported ? t('map.reported') : null}
            disputed={hasDisputed ? t('map.disputed') : null}
          />
          {unmapped.length > 0 && (
            <p data-testid="unmapped">
              {t('agriculture.unmapped', {
                names: unmapped
                  .map((g) => g.label[lang])
                  .sort(cmp)
                  .join(', '),
              })}
            </p>
          )}
          <div className="geo-credits">
            <p>{t('map.boundaries', { attribution: geometry.record.attribution[lang] })}</p>
            <p data-testid="boundary-disclaimer">{geometry.record.disclaimer[lang]}</p>
            {geometry.record.notes && geometry.record.notes.length > 0 && (
              <>
                <h3>{t('map.notesHeading')}</h3>
                <ul data-testid="boundary-notes">
                  {geometry.record.notes.map((n) => (
                    <li key={n.geo_id}>
                      <strong>{release.geoById.get(n.geo_id)?.label[lang] ?? n.geo_id}</strong>: {n.text[lang]}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function StatusCells({ o }: { o: Observation }) {
  const { t } = useLang();
  return (
    <>
      <td>{t(`status.${o.status}`)}</td>
      <td>{o.flags.length > 0 ? o.flags.join(', ') : '–'}</td>
    </>
  );
}

interface TableSectionProps {
  release: LoadedRelease;
  series: Series;
  observations: Observation[];
  period: string;
  periodLabel: string;
  unit: string;
  onSelect: (geoId: string) => void;
}

function TableSection({ release, series, observations, period, periodLabel, unit, onSelect }: TableSectionProps) {
  const { t, lang } = useLang();
  const [filter, setFilter] = useState<AreaFilter>('areas');
  const rows = useMemo(
    () => tableRows(observations, period, filter, release.geoById, compareNames(lang), (g) => g.label[lang]),
    [observations, period, filter, release, lang],
  );
  return (
    <section aria-labelledby="ag-table" className="agriculture__table">
      <h2 id="ag-table">{t('agriculture.tableHeading')}</h2>
      <fieldset className="agriculture__filter">
        <legend>{t('agriculture.filterLabel')}</legend>
        {(['areas', 'aggregates'] as const).map((f) => (
          <label key={f}>
            <input type="radio" name="area-filter" value={f} checked={filter === f} onChange={() => setFilter(f)} /> {t(`agriculture.filter.${f}`)}
          </label>
        ))}
      </fieldset>
      {rows.length === 0 ? (
        <p>{t('agriculture.noRows')}</p>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="ag-table-caption">
          <table data-testid="values-table">
            <caption id="ag-table-caption">{t('agriculture.tableCaption', { series: series.label[lang], unit, period: periodLabel })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('agriculture.columns.area')}</th>
                <th scope="col" className="num">
                  {t('agriculture.columns.value', { unit })}
                </th>
                <th scope="col">{t('agriculture.columns.status')}</th>
                <th scope="col">{t('agriculture.columns.flags')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ observation: o, geography: g }) => (
                <tr key={g.geo_id} data-geo={g.geo_id}>
                  <th scope="row">
                    <button type="button" className="link-button" onClick={() => onSelect(g.geo_id)} aria-label={t('agriculture.selectArea', { name: g.label[lang] })}>
                      {g.label[lang]}
                    </button>
                  </th>
                  <td className="num">{formatObservationValue(o, lang, '', { digits: series.display_precision })}</td>
                  <StatusCells o={o} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

interface TrendSectionProps {
  release: LoadedRelease;
  series: Series;
  observations: Observation[];
  /** False while older shards are loading: the trend waits for every year. */
  complete: boolean;
  geography: Geography;
  scheme: 'light' | 'dark';
  onClear: () => void;
}

function TrendSection({ release, series, observations, complete, geography, scheme, onClear }: TrendSectionProps) {
  const { t, lang } = useLang();
  const rows = useMemo(() => trend(observations, geography.geo_id, release.periodById), [observations, geography, release]);
  const points: TrendPoint[] = useMemo(() => rows.map((r) => ({ label: r.period.label[lang], value: hasNumber(r.observation) ? r.observation.numeric_value : null })), [rows, lang]);
  const byLabel = useMemo(() => new Map(rows.map((r) => [r.period.label[lang], r.observation])), [rows, lang]);
  const formatValue = useCallback(
    (p: TrendPoint) => formatObservationValue(byLabel.get(p.label), lang, series.unit.code, { digits: series.display_precision }),
    [byLabel, lang, series],
  );
  const formatAxis = useCallback((v: number) => formatCompact(v, lang), [lang]);
  const area = geography.label[lang];
  const unit = series.unit.label[lang];
  return (
    <section aria-labelledby="ag-trend" className="agriculture__trend" data-testid="trend">
      <h2 id="ag-trend">{t('agriculture.trendHeading', { series: series.label[lang], area })}</h2>
      <button type="button" onClick={onClear} data-testid="clear-selection">
        {t('agriculture.clearSelection')}
      </button>
      {!complete ? (
        <p role="status">{t('agriculture.trendLoading')}</p>
      ) : rows.length === 0 ? (
        <p>{t('agriculture.trendEmpty', { area })}</p>
      ) : (
        <>
          {points.some((p) => p.value !== null) && <TrendChart points={points} formatValue={formatValue} formatAxis={formatAxis} scheme={scheme} loading={t('agriculture.trendLoading')} />}
          <details>
            <summary>{t('agriculture.trendTable')}</summary>
            <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="ag-trend-caption">
              <table data-testid="trend-table">
                <caption id="ag-trend-caption">{t('agriculture.trendCaption', { series: series.label[lang], area, unit })}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('agriculture.columns.period')}</th>
                    <th scope="col" className="num">
                      {t('agriculture.columns.value', { unit })}
                    </th>
                    <th scope="col">{t('agriculture.columns.status')}</th>
                    <th scope="col">{t('agriculture.columns.flags')}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...rows].reverse().map(({ observation: o, period: p }) => (
                    <tr key={p.period_id}>
                      <th scope="row">{p.label[lang]}</th>
                      <td className="num">{formatObservationValue(o, lang, '', { digits: series.display_precision })}</td>
                      <StatusCells o={o} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
