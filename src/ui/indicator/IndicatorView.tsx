// Indicator view (M2-07; R-UX-02 to R-UX-05, R-STAT-05; P-SH-04, P-SH-08): one view for any registered
// series of a module. A theme and indicator picker grouped by theme and item, a period slider, a
// choropleth with its legend and notes, a table of the same values with periods, bounds, statuses, and
// flags, the trend of a selected area with its bounds band, and exports. The view state comes from the
// shell as props (D-18): the series id and period travel in the URL; the theme follows the series.
// Moved here from the agriculture module so that feature modules share it without importing each other.
import { createPortal } from 'react-dom';
import { type ChangeEvent, type ReactNode, Suspense, useCallback, useId, useMemo, useRef, useState } from 'react';
import {
  type BoundaryFeature,
  effectiveScale,
  type ExportLegendSwatch,
  type Geography,
  hasNumber,
  imageFileName,
  lowBandwidthOn,
  nativePeriodIds,
  type Observation,
  type Period,
  type PlaybackPauseReason,
  type Scale,
  type Series,
  type ViewState,
  barShares,
} from '@/core';
import { earlierShards, type EarlierShards, type LoadedGeometry, type LoadedRelease, useGeometry, useSeries } from '@/data';
import { classColours, divergingColours, GeoMap, Legend, type LegendClass, MAX_CLASSES, MAX_SYMBOL_RADIUS, PALETTES, useColourScheme, useReducedMotion } from '@/geo';
import { compareNames, DEVELOPER_NAME, formatBound, formatCompact, formatNumber, formatObservationValue, formatPercent, LANGS, type Lang, useLang } from '@/i18n';
import { saveDataRequested } from '../bandwidth';
import { Badge } from '../Badge';
import { buildSeriesCaptionLines } from '../captionMeta';
import { downloadText } from '../download';
import { DownloadMenu } from '../DownloadMenu';
import { FilterSheet } from '../FilterSheet';
import { ImageExportButtons } from '../ImageExportButtons';
import { lazyModule } from '../lazyModule';
import { ReproducePanel } from '../ReproducePanel';
import { Select } from '../Select';
import { LoadingRegion, Skeleton } from '../Skeleton';
import { StateMessage } from '../StateMessage';
import { TableBar, TableEmpty, TableTools, useTableWindow } from '../TableTools';
import { TrendChart, type TrendPoint } from '../TrendChart';
import { offersChange, offersSymbols, rankInfo, symbolRadii, symbolSizes } from './change';
import { ChangeSection } from './ChangeSection';
import { csvFor, exportFileName, metadata } from './exports';
import { activeFilterCount } from './filters';
import { rangeLabels } from './text';
import './indicator.css';
import {
  type AreaFilter,
  band,
  chooseTheme,
  choosePeriod,
  type Classes,
  type Coverage,
  chooseSeries,
  derivedMethod,
  growthOf,
  hasBounds,
  isTemperatureAnomaly,
  type IndicatorModule,
  boundsLevel,
  coverage,
  legendNotes,
  mapClasses,
  releaseFixedClasses,
  mapFills,
  periodsWithValues,
  shownObservations,
  showsLatestPerArea,
  tableRows,
  themeGroups,
  trend,
  unmappedAreas,
} from './model';

type T = ReturnType<typeof useLang>['t'];

const PlaybackEngine = lazyModule(() => import('./PlaybackEngine'));

export interface IndicatorViewProps {
  module: IndicatorModule;
  release: LoadedRelease;
  /** The series to show, chosen by the module from its series and the URL. */
  series: Series;
  /** Every series the module offers, for the picker. */
  options: readonly Series[];
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
  /** Show compound annual growth with its missing years under the trend (M3-06, P-TR-08). */
  growth?: boolean;
  /** Trade bilateral-absent notice in Reproduce panel when TM shards are omitted (owner action 12). */
  bilateralAbsent?: boolean;
  seriesDetails?: ReactNode;
  periodActions?: (period: Period) => ReactNode;
}

function methodName(series: Series, t: T): string {
  const method = derivedMethod(series);
  return method ? t(`indicator.methods.${method}`) : (series.derived_method_id ?? '');
}

/** "Calendar year", "3-year average", and so on. */
export function periodKind(p: Period, t: T): string {
  if (p.calendar === 'meteorological_year') return t('indicator.periodKind.meteorologicalYear');
  return t(`indicator.periodKind.${p.frequency}`, { years: p.window_years ?? '' });
}

/** The period of a value as the table shows it: its label, with its type unless it is a calendar year. */
export function periodText(p: Period, lang: Lang, t: T): string {
  return p.frequency === 'annual' ? p.label[lang] : `${p.label[lang]} (${periodKind(p, t)})`;
}

/** The bounds of a value as text: "0.8 to 1.4", "<0.5 to 1.4", or the "none" word. */
function boundsText(o: Observation, series: Series, lang: Lang, t: T): string {
  const opts = { digits: series.display_precision };
  const lower = formatBound(o, 'lower', lang, opts);
  const upper = formatBound(o, 'upper', lang, opts);
  return lower === null && upper === null ? t('indicator.noBounds') : t('indicator.boundsRange', { lower: lower ?? '–', upper: upper ?? '–' });
}

export function IndicatorView({ module, release, series, options, view, update, growth = false, bilateralAbsent = false, seriesDetails, periodActions }: IndicatorViewProps) {
  const { t, lang } = useLang();
  const [requestedTheme, setRequestedTheme] = useState<string | null>(null);
  // The filter sheet's state lives here, above the keyed SeriesView, so it stays open when a new series rebuilds the view (UX-10).
  const [sheetOpen, setSheetOpen] = useState(false);
  const groups = useMemo(() => themeGroups(options, module, lang, compareNames(lang)), [options, module, lang]);
  const theme = chooseTheme(series, module, requestedTheme);
  const group = groups.find((g) => g.theme.id === theme?.id) ?? groups[0];

  const onTheme = (e: ChangeEvent<HTMLSelectElement>) => {
    const next = groups.find((g) => g.theme.id === e.target.value);
    const first = next?.items[0]?.series[0];
    setRequestedTheme(e.target.value);
    if (next && first && !next.items.some((i) => i.series.some((s) => s.series_id === series.series_id))) update({ indicator: first.series_id });
  };
  const onSeries = (e: ChangeEvent<HTMLSelectElement>) => update({ indicator: e.target.value });

  const picker = (
    <>
      <label>
        {t('indicator.themeLabel')}{' '}
        <Select value={group?.theme.id ?? ''} onChange={onTheme} data-testid="theme-select">
          {groups.map((g) => (
            <option key={g.theme.id} value={g.theme.id}>
              {g.theme.label[lang]}
            </option>
          ))}
        </Select>
      </label>
      <label>
        {t('indicator.seriesLabel')}{' '}
        <Select value={series.series_id} onChange={onSeries} data-testid="series-select">
          {group?.items.map((item) => (
            <optgroup key={item.key} label={item.label}>
              {item.series.map((s) => {
                const label = s.provenance_class === 'derived' ? t('indicator.derivedOption', { label: s.label[lang] }) : s.label[lang];
                const suffix = t('climate.experimentalSuffix');
                return (
                  <option key={s.series_id} value={s.series_id}>
                    {module === 'climate' && s.status === 'experimental' && !label.endsWith(suffix) ? `${label} ${suffix}` : label}
                  </option>
                );
              })}
            </optgroup>
          ))}
        </Select>
      </label>
      {view.indicator !== null && view.indicator !== series.series_id && (
        <p role="status" className="indicator__note" data-testid="indicator-replaced">
          {t('indicator.replaced', {
            requested: release.seriesById.get(view.indicator)?.label[lang] ?? view.indicator,
            shown: series.label[lang],
          })}
        </p>
      )}
    </>
  );

  return (
    <SeriesView
      key={series.series_id}
      sheetOpen={sheetOpen}
      onSheetOpenChange={setSheetOpen}
      defaultSeries={chooseSeries(null, options, module)?.series_id ?? null}
      release={release}
      series={series}
      picker={picker}
      view={view}
      update={update}
      growth={growth}
      bilateralAbsent={bilateralAbsent}
      seriesDetails={seriesDetails}
      periodActions={periodActions}
    />
  );
}

interface SeriesViewProps {
  /** The series the module opens on, for the filter count. */
  defaultSeries: string | null;
  sheetOpen: boolean;
  onSheetOpenChange: (open: boolean) => void;
  release: LoadedRelease;
  series: Series;
  picker: ReactNode;
  view: ViewState;
  update: IndicatorViewProps['update'];
  growth: boolean;
  bilateralAbsent: boolean;
  seriesDetails?: ReactNode;
  periodActions?: IndicatorViewProps['periodActions'];
}

function SeriesView({ defaultSeries, sheetOpen, onSheetOpenChange, release, series, picker, view, update, growth, bilateralAbsent, seriesDetails, periodActions }: SeriesViewProps) {
  const { t, lang, fixedT } = useLang();
  const scheme = useColourScheme();
  const reducedMotion = useReducedMotion();
  const geometryResult = useGeometry();
  const periodBarRef = useRef<HTMLDivElement>(null);
  const [slotTop, setSlotTop] = useState<HTMLDivElement | null>(null);
  const [slotBottom, setSlotBottom] = useState<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  // The fixed scale takes its classes from every period. When the release carries them (M3-01, ADR
  // 0005), the map needs only the shown period, like the quantile scale: the newest shard comes first,
  // and the older decades only once the boundaries are in (R-PERF, time to a usable map). Without them,
  // the fixed map waits for every shard, since colours from the newest shard alone would change once
  // the rest arrived. Each area's latest survey needs every shard.
  // Low-bandwidth mode (P-SH-16) starts on the simple map and, where the map needs only the shown
  // period, holds the older shards until the reader asks for them, or the link names an earlier period.
  const lite = lowBandwidthOn(view, saveDataRequested());
  const releasedClasses = useMemo(() => releaseFixedClasses(series, MAX_CLASSES), [series]);
  const scale = effectiveScale(view, lite, releasedClasses !== null);
  const latestPerArea = showsLatestPerArea(series);
  const needsAll = (scale === 'fixed' && releasedClasses === null) || latestPerArea;
  const boundariesPending = geometryResult.status === 'loading' || geometryResult.status === 'idle';
  const olderShards = useMemo(() => earlierShards(release, series.series_id), [release, series.series_id]);
  const [earlierAskedFor, setEarlierAskedFor] = useState<string | null>(null);
  const linkNeedsEarlier =
    olderShards !== null &&
    [view.period, view.changeFrom].some((id) => {
      const p = id ? release.periodById.get(id) : undefined;
      return p !== undefined && p.start < olderShards.newestStart;
    });
  const held = lite && !needsAll && olderShards !== null && earlierAskedFor !== series.series_id && !linkNeedsEarlier;
  const loadEarlier = () => setEarlierAskedFor(series.series_id);
  const data = useSeries(series.series_id, undefined, undefined, { newestFirst: !needsAll, holdOlder: !needsAll && (boundariesPending || held) });
  const complete = data.status === 'ready';
  const meteorological = isTemperatureAnomaly(series);
  const geometry = geometryResult.status === 'ready' ? geometryResult.geometry : null;
  const observations = data.observations;

  const periods = useMemo(() => (observations ? periodsWithValues(observations, release.geoById, release.periodById) : []), [observations, release]);
  const periodIds = useMemo(() => nativePeriodIds(periods), [periods]);
  // Until every shard is in, the latest period is known only once the newest shard has values, and a
  // period asked for in the link may still be on its way: wait rather than report it unavailable.
  const waiting = !complete && (needsAll || periods.length === 0 || (view.period !== null && !periods.some((p) => p.period_id === view.period)));
  const requested = latestPerArea ? null : view.period;
  // The page keeps the boxes its content will fill while the values load (UX-09), so nothing below moves.
  const loadingData = data.status === 'loading' || data.status === 'idle' || (data.status === 'partial' && waiting);
  const { period, unavailable } = useMemo(() => (waiting ? { period: null, unavailable: null } : choosePeriod(requested, periods)), [waiting, requested, periods]);
  const shown = useMemo(() => (observations && period ? shownObservations(observations, period.period_id, series, release.periodById) : []), [observations, period, series, release]);
  const periodLabel = period?.label[lang] ?? '';
  // Headings and captions name the period with its type ("2023–2025 (3-year average)"), whatever the
  // series label says; the slider shows the label alone, beside its type.
  const periodTitle = period ? periodText(period, lang, t) : '';
  const seriesLabel = series.label[lang];
  const unit = series.unit.label[lang];
  const index = period ? periods.findIndex((p) => p.period_id === period.period_id) : -1;
  // Change between two periods (P-SH-21): the start comes from the link; it must have values and come
  // before the shown period, else the values are shown with a note.
  const canChange = offersChange(series) && periods.length >= 2;
  const changeOn = canChange && view.changeFrom !== null;
  const fromPeriod = changeOn ? periods.find((p) => p.period_id === view.changeFrom) : undefined;
  const changeValid = fromPeriod !== undefined && period !== null && fromPeriod.start < period.start;
  const earlier = period ? periods.filter((p) => p.start < period.start) : [];
  const observedSourceIds = useMemo(() => (observations ? new Set(observations.map((o) => o.source_release_id)) : undefined), [observations]);
  const startChange = () => {
    setPlaying(false);
    if (index > 0) update({ changeFrom: (periods[Math.max(0, index - 10)] as Period).period_id });
    else update({ changeFrom: (periods[0] as Period).period_id, period: null });
  };

  const announceStep = useCallback(
    (p: Period) => {
      setAnnouncement(t('indicator.playback.stepAnnounce', { period: p.label[lang], kind: periodKind(p, t) }));
    },
    [lang, t],
  );

  const stepToIndex = (targetIdx: number) => {
    const target = periods[targetIdx];
    if (!target) return;
    setPlaying(false);
    update({ period: target.period_id }, 'replace');
    announceStep(target);
  };

  const onPlaybackStep = useCallback(
    (nextPeriodId: string) => {
      update({ period: nextPeriodId }, 'replace');
      const nextPeriod = release.periodById.get(nextPeriodId);
      if (nextPeriod) announceStep(nextPeriod);
    },
    [update, release, announceStep],
  );

  const onPlaybackStopped = useCallback(
    (reason: PlaybackPauseReason) => {
      setPlaying(false);
      if (!period) return;
      if (reason === 'end') {
        setAnnouncement(t('indicator.playback.ended', { period: period.label[lang] }));
      } else if (reason !== 'user') {
        setAnnouncement(t('indicator.playback.paused', { period: period.label[lang] }));
      }
    },
    [period, lang, t],
  );

  const interactiveUpdate = useCallback<IndicatorViewProps['update']>(
    (patch, mode) => {
      setPlaying(false);
      update(patch, mode);
    },
    [update],
  );

  const togglePlayback = () => {
    if (playing) {
      setPlaying(false);
      if (period) setAnnouncement(t('indicator.playback.paused', { period: period.label[lang] }));
    } else if (!reducedMotion && periods.length >= 2 && period) {
      setPlaying(true);
    }
  };

  const filterCount = activeFilterCount(view, series.series_id, { scale: effectiveScale({ scale: null }, lite, releasedClasses !== null), series: defaultSeries });

  const controls = (
    <>
      <FilterSheet count={filterCount} open={sheetOpen} onOpenChange={onSheetOpenChange}>
      <form className="indicator__controls" aria-label={t('indicator.controlsLabel')} onSubmit={(e) => e.preventDefault()}>
        {picker}
        {canChange && (
          <fieldset className="indicator__scale" data-testid="show-control">
            <legend>{t('indicator.showLabel')}</legend>
            <label>
              <input
                type="radio"
                name="show"
                value="values"
                checked={!changeOn}
                onChange={() => {
                  setPlaying(false);
                  update({ changeFrom: null });
                }}
              />{' '}
              {t('indicator.show.values')}
            </label>
            <label>
              <input type="radio" name="show" value="change" checked={changeOn} onChange={startChange} /> {t('indicator.show.change')}
            </label>
          </fieldset>
        )}
        {changeOn && earlier.length > 0 && (
          <label>
            {t('indicator.changeFromLabel')}{' '}
            <select
              value={changeValid ? (fromPeriod as Period).period_id : ''}
              onChange={(e) => {
                setPlaying(false);
                update({ changeFrom: e.target.value }, 'replace');
              }}
              data-testid="change-from"
            >
              {!changeValid && <option value="" disabled />}
              {earlier.map((p) => (
                <option key={p.period_id} value={p.period_id}>
                  {p.label[lang]}
                </option>
              ))}
            </select>
          </label>
        )}
        {!changeValid && (
          <fieldset className="indicator__scale">
            <legend>{t('indicator.scaleLabel')}</legend>
            {(['fixed', 'quantile'] as const).map((s) => (
              <label key={s}>
                <input
                  type="radio"
                  name="scale"
                  value={s}
                  checked={scale === s}
                  onChange={() => {
                    setPlaying(false);
                    update({ scale: s }, 'replace');
                  }}
                />{' '}
                {t(`indicator.scale.${s}`)}
              </label>
            ))}
          </fieldset>
        )}
        {!changeValid && offersSymbols(series) && (
          <fieldset className="indicator__scale" data-testid="map-mode">
            <legend>{t('indicator.mapModeLabel')}</legend>
            {(['choropleth', 'symbols'] as const).map((m) => (
              <label key={m}>
                <input
                  type="radio"
                  name="map-mode"
                  value={m}
                  checked={view.mapMode === m}
                  onChange={() => {
                    setPlaying(false);
                    update({ mapMode: m }, 'replace');
                  }}
                />{' '}
                {t(`indicator.mapMode.${m}`)}
              </label>
            ))}
          </fieldset>
        )}
      </form>
      </FilterSheet>

      <p className="indicator__provenance" data-testid="series-provenance">
        {series.provenance_class === 'derived' ? t('indicator.provenance.derived', { method: methodName(series, t) }) : t(`indicator.provenance.${series.provenance_class}`)}
      </p>
      {series.provenance_class === 'derived' && (
        <p className="indicator__definition" data-testid="series-definition">
          {series.definition[lang]}
        </p>
      )}

      {seriesDetails}
      {latestPerArea ? (
        complete && <p data-testid="latest-per-area">{t('indicator.latestPerArea')}</p>
      ) : (
        <div className="indicator__period" data-testid="period-control" ref={periodBarRef}>
          <label htmlFor="indicator-period">{t('indicator.periodLabel')}</label>
          <div className="indicator__playback" role="group" aria-label={t('indicator.playback.controlsLabel')}>
            <button type="button" data-testid="period-prev" disabled={index <= 0 || !period} onClick={() => stepToIndex(index - 1)}>
              {t('indicator.playback.prev')}
            </button>
            {!reducedMotion && (
              <button
                type="button"
                data-testid="period-play"
                aria-pressed={playing}
                aria-describedby={held && olderShards ? 'playback-held-note' : undefined}
                disabled={periods.length < 2 || !period}
                onClick={togglePlayback}
              >
                {playing ? t('indicator.playback.pause') : t('indicator.playback.play')}
              </button>
            )}
            <button type="button" data-testid="period-next" disabled={index < 0 || index >= periods.length - 1 || !period} onClick={() => stepToIndex(index + 1)}>
              {t('indicator.playback.next')}
            </button>
          </div>
          <input
            id="indicator-period"
            type="range"
            min={0}
            max={Math.max(periods.length - 1, 0)}
            step={1}
            value={Math.max(index, 0)}
            disabled={periods.length < 2 || !period}
            aria-valuetext={periodLabel}
            data-testid="period-slider"
            onChange={(e) => {
              setPlaying(false);
              const p = periods[Number(e.target.value)];
              if (p) update({ period: p.period_id }, 'replace');
            }}
          />
          <output htmlFor="indicator-period" data-testid="period-value">
            {periodLabel}
          </output>
          <button
            type="button"
            data-testid="period-latest"
            disabled={view.period === null || !period}
            onClick={() => {
              setPlaying(false);
              update({ period: null });
            }}
          >
            {t('indicator.latestButton')}
          </button>
          {period && (
            <p className="indicator__period-kind" data-testid="period-kind">
              {t('indicator.periodKindLabel', { kind: periodKind(period, t) })}
            </p>
          )}
          {reducedMotion && periods.length >= 2 && (
            <p className="indicator__note indicator__period-kind" data-testid="playback-reduced-motion">
              {t('indicator.playback.reducedMotion')}
            </p>
          )}
          {held && olderShards && (
            <p className="indicator__note indicator__period-kind" id="playback-held-note" data-testid="playback-held-notice">
              {meteorological ? t('indicator.playback.heldNoticePeriods') : t('indicator.playback.heldNotice', { from: olderShards.from.slice(0, 4), to: olderShards.to.slice(0, 4) })}
            </p>
          )}
          <span className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-testid="period-announcement">
            {announcement}
          </span>
          {playing && !reducedMotion && (
            <Suspense fallback={null}>
              <PlaybackEngine
                periodIds={periodIds}
                activePeriodId={period?.period_id ?? null}
                dataReady={!waiting && observations !== null && period !== null}
                reducedMotion={reducedMotion}
                hasHeldEarlier={held}
                containerRef={periodBarRef}
                onStepPeriod={onPlaybackStep}
                onStopped={onPlaybackStopped}
              />
            </Suspense>
          )}
        </div>
      )}

      {unavailable && period && (
        <StateMessage kind="empty" role="status" data-testid="period-unavailable">
          {t('indicator.periodUnavailable', { period: unavailable, shown: periodLabel })}
        </StateMessage>
      )}
      {period && periodActions?.(period)}

      {data.status === 'error' && <StateMessage kind="error" role="status" data-testid="series-error">{t(`data.errors.${data.error}`)}</StateMessage>}
      {data.status === 'partial' && !waiting && held && olderShards && <EarlierHeld earlier={olderShards} onLoad={loadEarlier} meteorological={meteorological} />}
      {data.status === 'partial' && !waiting && !held && (
        <p role="status" data-testid="loading-earlier">
          {t('indicator.loadingEarlier')}
        </p>
      )}
      {complete && observations && !period && <StateMessage kind="empty" data-testid="no-values">{t('indicator.noValues')}</StateMessage>}
      {changeOn && !changeValid && complete && period && (
        <StateMessage kind="empty" role="status" data-testid="change-unavailable">
          {t('indicator.change.fromUnavailable', { period: view.changeFrom ?? '', to: periodLabel })}
        </StateMessage>
      )}
    </>
  );

  // The three data files of the view, made when asked: the same files as before, from the same rows.
  const files = useMemo(() => {
    if (!observations || !period) return null;
    return {
      periodCsv: () => downloadText(exportFileName(release, series, latestPerArea ? 'latest' : period.period_id, 'csv'), csvFor(shown, series, release, lang), 'text/csv;charset=utf-8'),
      seriesCsv: () => downloadText(exportFileName(release, series, 'all', 'csv'), csvFor(observations, series, release, lang), 'text/csv;charset=utf-8'),
      metadataJson: () => {
        const disclaimer = Object.fromEntries(LANGS.map((l) => [l, fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })])) as {
          en: string;
          fr: string;
        };
        const meta = metadata({ release, series, observations, period: latestPerArea ? null : period, geometry, disclaimer, exportedAt: new Date().toISOString() });
        downloadText(exportFileName(release, series, 'metadata', 'json'), `${JSON.stringify(meta, null, 2)}\n`, 'application/json');
      },
    };
  }, [observations, period, release, series, latestPerArea, shown, lang, geometry, fixedT]);

  return (
    <>
      <div className="indicator__workspace" data-testid="indicator-workspace">
        <div className="indicator__stage">
          {observations && period && files && !changeValid && (
            <MapSection
              release={release}
              series={series}
              observations={observations}
              shown={shown}
              period={period}
              heading={latestPerArea ? t('indicator.mapHeadingLatest', { series: seriesLabel }) : t('indicator.mapHeading', { series: seriesLabel, period: periodTitle })}
              label={latestPerArea ? t('indicator.mapLabelLatest', { series: seriesLabel }) : t('indicator.mapLabel', { series: seriesLabel, period: periodTitle })}
              geometry={geometry}
              geometryError={geometryResult.status === 'error' ? geometryResult.error : null}
              scheme={scheme}
              scale={scale}
              releasedClasses={releasedClasses}
              complete={complete}
              lite={lite}
              view={view}
              update={interactiveUpdate}
              files={files}
              slotTop={slotTop}
              slotBottom={slotBottom}
            />
          )}
          {loadingData && <LoadingRegion shape="map" label={t('indicator.loading')} data-testid="stage-loading" />}
          {observations && period && changeValid && (
            <ChangeSection
              release={release}
              series={series}
              observations={observations}
              from={fromPeriod as Period}
              to={period}
              fromText={periodText(fromPeriod as Period, lang, t)}
              toText={periodTitle}
              geometry={geometry}
              geometryError={geometryResult.status === 'error' ? geometryResult.error : null}
              scheme={scheme}
              lite={lite}
              view={view}
              update={update}
            />
          )}
        </div>
        <div className="indicator__panel" role="group" aria-label={t('indicator.panelLabel')}>
          {loadingData && (
            <>
              <Skeleton shape="legend" />
              {view.geography && <Skeleton shape="area" />}
            </>
          )}
          <div ref={setSlotTop} className="indicator__slot" />
          {controls}
          <div ref={setSlotBottom} className="indicator__slot" />
        </div>
      </div>
      {loadingData && (
        <>
          {view.geography && <Skeleton shape="chart" />}
          <Skeleton shape="table" />
        </>
      )}
      {observations && period && files && (
        <>
          {view.geography && release.geoById.has(view.geography) && (
            <TrendSection
              release={release}
              series={series}
              observations={observations}
              complete={complete}
              held={held && olderShards ? { earlier: olderShards, onLoad: loadEarlier } : null}
              geography={release.geoById.get(view.geography) as Geography}
              scheme={scheme}
              onClear={() => interactiveUpdate({ geography: null })}
              growth={growth}
            />
          )}
          {!changeValid && (
            <TableSection
              release={release}
              series={series}
              shown={shown}
              caption={latestPerArea ? t('indicator.tableCaptionLatest', { series: seriesLabel, unit }) : t('indicator.tableCaption', { series: seriesLabel, unit, period: periodTitle })}
              unit={unit}
              onSelect={(geoId) => interactiveUpdate({ geography: geoId })}
            />
          )}
          <section aria-labelledby="ind-downloads" className="indicator__downloads">
            <h2 id="ind-downloads">{t('indicator.downloads')}</h2>
            <p>{t('indicator.downloadNote')}</p>
            {held && olderShards && !complete && <EarlierHeld earlier={olderShards} onLoad={loadEarlier} place="downloads" meteorological={meteorological} />}
            <ReproducePanel
              release={release}
              view={view}
              update={update}
              seriesList={[series]}
              observedSourceIds={observedSourceIds}
              bilateralAbsent={bilateralAbsent}
              downloads={[
                { id: 'period-csv', label: t('indicator.downloadPeriod'), onClick: files.periodCsv },
                { id: 'series-csv', label: t('indicator.downloadSeries'), disabled: !complete, onClick: files.seriesCsv },
                { id: 'metadata-json', label: t('indicator.downloadMetadata'), disabled: !complete, onClick: files.metadataJson },
              ]}
            />
          </section>
        </>
      )}
    </>
  );
}

/**
 * Low-bandwidth mode (P-SH-16): names the years held back and loads them when asked. The years come
 * from the manifest's shard ranges, so they are known before any of them is fetched.
 */
function EarlierHeld({ earlier, onLoad, place, meteorological }: { earlier: EarlierShards; onLoad: () => void; place?: 'trend' | 'downloads'; meteorological: boolean }) {
  const { t } = useLang();
  return (
    <div className="indicator__note" data-testid={place ? `earlier-held-${place}` : 'earlier-held'}>
      <p>{meteorological ? t('indicator.earlierHeldPeriods') : t('indicator.earlierHeld', { from: earlier.from.slice(0, 4), to: earlier.to.slice(0, 4) })}</p>
      <button type="button" onClick={onLoad} data-testid="load-earlier">
        {t('indicator.loadEarlier')}
      </button>
    </div>
  );
}

interface MapSectionProps {
  release: LoadedRelease;
  series: Series;
  observations: Observation[];
  shown: Observation[];
  period: Period;
  heading: string;
  label: string;
  geometry: LoadedGeometry | null;
  geometryError: string | null;
  scheme: 'light' | 'dark';
  scale: Scale;
  /** The fixed-scale classes the release carries, used instead of working them out (M3-01). */
  releasedClasses: Classes | null;
  /** Every shard is loaded; until then coverage counts only the years loaded so far. */
  complete: boolean;
  /** Low-bandwidth mode: the simple map first. */
  lite: boolean;
  view: ViewState;
  update: IndicatorViewProps['update'];
  /** Places in the panel, above and below the controls, where the map's own parts (legend, area, files) go. */
  slotTop: HTMLElement | null;
  slotBottom: HTMLElement | null;
  files: DataFiles;
}

/** The three data files of the view, each made when asked. */
interface DataFiles {
  periodCsv: () => void;
  seriesCsv: () => void;
  metadataJson: () => void;
}

function MapSection(props: MapSectionProps) {
  const { release, series, observations, shown, period, heading, label, geometry, geometryError, scheme, scale, releasedClasses, complete, lite, view, update, slotTop, slotBottom, files } = props;
  const { t, lang } = useLang();
  const symbolsOn = view.mapMode === 'symbols' && offersSymbols(series);
  const zeroCentred = isTemperatureAnomaly(series);
  // The fixed scale's classes come from every period, so they do not change with the period shown
  // (R-PERF, filter response): taken from the release where it carries them, otherwise worked out once
  // per series, not on every move of the slider.
  const fixedClasses = useMemo(
    () => (scale === 'fixed' ? (releasedClasses ?? mapClasses(observations, [], 'fixed', release.geoById, MAX_CLASSES, zeroCentred)) : null),
    [observations, scale, release, releasedClasses, zeroCentred],
  );
  const periodClasses = useMemo(
    () => (scale === 'fixed' ? null : mapClasses(observations, shown, scale, release.geoById, MAX_CLASSES, zeroCentred)),
    [observations, shown, scale, release, zeroCentred],
  );
  const classes = (fixedClasses ?? periodClasses) as Classes;
  // Under symbols the fill only says which areas have a value; the circles carry the amount.
  const valueFills = useMemo(() => mapFills(shown, classes, release.geoById), [shown, classes, release]);
  const fills = useMemo(() => (symbolsOn ? new Map([...valueFills].map(([id, f]) => [id, f.kind === 'class' ? ({ kind: 'class', index: 0 } as const) : f])) : valueFills), [symbolsOn, valueFills]);
  const colours = useMemo(
    () => (symbolsOn ? [PALETTES[scheme].symbolBase] : classes.diverging ? divergingColours(classes.count, scheme) : classColours(classes.count, scheme)),
    [symbolsOn, classes, scheme],
  );
  const symbols = useMemo(() => (symbolsOn ? symbolRadii(shown, release.geoById, MAX_SYMBOL_RADIUS) : null), [symbolsOn, shown, release]);
  const sizes = useMemo(
    () => (symbolsOn ? symbolSizes(shown, release.geoById, MAX_SYMBOL_RADIUS).map((s) => ({ radius: s.radius, label: formatNumber(s.value, lang, { digits: series.display_precision }) })) : []),
    [symbolsOn, shown, release, lang, series.display_precision],
  );
  const byGeo = useMemo(() => new Map(shown.map((o) => [o.geo_id, o])), [shown]);
  const notes = useMemo(() => legendNotes(shown, release.geoById, release.periodById), [shown, release]);
  const cover = useMemo(() => coverage(observations, shown, release.geoById), [observations, shown, release]);
  const unit = series.unit.code;

  const describe = useCallback(
    (f: BoundaryFeature): string => {
      const { geo_id: geoId, treatment, name } = f.properties;
      const geoName = (geoId ? release.geoById.get(geoId)?.label[lang] : undefined) ?? name?.[lang] ?? t('map.unnamed');
      if (treatment === 'disputed_no_value') return t('map.tooltip.disputed', { name: geoName });
      const o = geoId ? byGeo.get(geoId) : undefined;
      if (!o) return t('map.tooltip.noData', { name: geoName });
      const value = formatObservationValue(o, lang, unit, { digits: series.display_precision });
      const p = release.periodById.get(o.period_id);
      return t('map.tooltip.value', { name: geoName, value: p && p.period_id !== period.period_id ? `${value} (${p.label[lang]})` : value });
    },
    [release, byGeo, lang, t, unit, series.display_precision, period],
  );

  const legendClasses: LegendClass[] = symbolsOn ? [] : rangeLabels(classes, lang, t).map((l, i) => ({ label: l, colour: colours[i] as string }));
  const hasReported = [...fills.values()].some((f) => f.kind === 'reported');
  const hasDisputed = geometry?.collection.features.some((f) => f.properties.treatment === 'disputed_no_value') ?? false;
  const unmapped = geometry ? unmappedAreas(shown, geometry.mapped, release.geoById) : [];
  const cmp = compareNames(lang);
  const legendText: string[] = [];
  if (notes.censored > 0) legendText.push(t('indicator.legend.censored', { count: notes.censored }));
  if (classes.diverging && !symbolsOn) legendText.push(t('indicator.legend.diverging'));
  if (symbolsOn) legendText.push(t('indicator.legend.symbols'));
  if (notes.mixed) legendText.push(t('indicator.legend.mixed', { first: notes.mixed.first.label[lang], last: notes.mixed.last.label[lang] }));
  else if (period.frequency === 'multi_year') legendText.push(t('indicator.legend.multiYear', { years: period.window_years ?? '', period: period.label[lang] }));
  else if (period.frequency === 'census_round') legendText.push(t('indicator.legend.census'));

  const exportMap = async (format: 'svg' | 'png') => {
    if (!geometry) return;
    const { exportMapImage } = await import('../exportImage');
    const exportColours = symbolsOn ? [PALETTES.light.symbolBase] : classes.diverging ? divergingColours(classes.count, 'light') : classColours(classes.count, 'light');
    const exportLegendClasses = symbolsOn ? [] : rangeLabels(classes, lang, t).map((lbl, i) => ({ label: lbl, colour: exportColours[i] as string }));
    const swatches: ExportLegendSwatch[] = [
      ...(symbolsOn ? [{ label: t('indicator.symbolBase'), colour: PALETTES.light.symbolBase }] : []),
      ...exportLegendClasses.map((c) => ({ label: c.label, colour: c.colour })),
      { label: t('map.noData'), colour: PALETTES.light.noData },
      ...(hasReported ? [{ label: t('map.reported'), hatch: 'reported' as const }] : []),
      ...(hasDisputed ? [{ label: t('map.disputed'), hatch: 'disputed' as const }] : []),
    ];
    const observedSources = new Set(shown.map((o) => o.source_release_id));
    const captionLines = buildSeriesCaptionLines({
      kind: 'map',
      release,
      seriesList: [series],
      periods: periodText(period, lang, t),
      observedSourceIds: observedSources,
      geometry,
      lang,
      t,
    });
    await exportMapImage({
      format,
      fileName: imageFileName(release.pointer.release_id, release.manifest.synthetic, `${series.series_id}_${period.period_id}_map`, format),
      collection: geometry.collection,
      fills,
      colours: exportColours,
      scheme: 'light',
      selected: view.geography,
      symbols,
      title: heading,
      subtitle: series.unit.label[lang],
      legend: {
        title: series.unit.label[lang],
        swatches,
        ...(sizes.length > 0 ? { circles: sizes } : {}),
        ...(legendText.length > 0 ? { notes: legendText } : {}),
      },
      captionLines,
    });
  };
  const area = view.geography ? release.geoById.get(view.geography) : undefined;
  const areaObservation = view.geography ? byGeo.get(view.geography) : undefined;

  return (
    <>
      <section aria-labelledby="ind-map" className="indicator__map">
        <h2 id="ind-map">{heading}</h2>
        <CoverageNote cover={cover} complete={complete} />
        {geometryError && <StateMessage kind="error" role="status">{t(`data.errors.${geometryError as 'invalid'}`)}</StateMessage>}
        {geometry && (
          <GeoMap
            collection={geometry.collection}
            fills={fills}
            colours={colours}
            scheme={scheme}
            selected={view.geography}
            onSelect={(geoId) => update({ geography: geoId })}
            describe={describe}
            label={label}
            symbols={symbols}
            startSimple={lite}
            projection={view.projection}
            onProjectionChange={(projection) => update({ projection }, 'replace')}
          />
        )}
      </section>
      {slotTop &&
        createPortal(
          <>
            {geometry && (
              <>
                <Legend
                  title={series.unit.label[lang]}
                  classes={legendClasses}
                  sizes={sizes}
                  base={symbolsOn ? t('indicator.symbolBase') : null}
                  scheme={scheme}
                  noData={t('map.noData')}
                  reported={hasReported ? t('map.reported') : null}
                  disputed={hasDisputed ? t('map.disputed') : null}
                  notes={legendText}
                />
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
            )}
            {area && (
              <section className="indicator__area" aria-labelledby="ind-area" data-testid="area-card">
                <h3 id="ind-area">{t('indicator.areaCard.heading')}</h3>
                <p className="indicator__area-name">{area.label[lang]}</p>
                <p data-testid="area-card-value">
                  {areaObservation
                    ? formatObservationValue(areaObservation, lang, unit, { digits: series.display_precision }) +
                      (areaObservation.period_id !== period.period_id ? ` (${release.periodById.get(areaObservation.period_id)?.label[lang] ?? areaObservation.period_id})` : '')
                    : t('map.tooltip.noData', { name: area.label[lang] })}
                </p>
                {areaObservation && areaObservation.flags.length > 0 && (
                  <p>
                    <Badge>{areaObservation.flags.join(', ')}</Badge>
                  </p>
                )}
              </section>
            )}
          </>,
          slotTop,
        )}
      {slotBottom &&
        createPortal(
          <>
            <DownloadMenu
              testId="download-menu"
              label={t('indicator.downloadMenu')}
              items={[
                { id: 'period-csv', testId: 'download-year', label: t('indicator.downloadPeriod'), onClick: files.periodCsv },
                { id: 'series-csv', testId: 'download-series', label: t('indicator.downloadSeries'), disabled: !complete, onClick: files.seriesCsv },
                { id: 'metadata-json', testId: 'download-metadata', label: t('indicator.downloadMetadata'), disabled: !complete, onClick: files.metadataJson },
                ...(geometry
                  ? [
                      { id: 'map-svg', testId: 'export-map-svg', label: t('exportImage.mapSvg'), onClick: () => exportMap('svg') },
                      { id: 'map-png', testId: 'export-map-png', label: t('exportImage.mapPng'), onClick: () => exportMap('png') },
                    ]
                  : []),
              ]}
            />
            {geometry && (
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
            )}
          </>,
          slotBottom,
        )}
    </>
  );
}

function StatusCells({ o }: { o: Observation }) {
  const { t } = useLang();
  return (
    <>
      <td>{t(`status.${o.status}`)}</td>
      <td>{o.flags.length > 0 ? <Badge>{o.flags.join(', ')}</Badge> : '–'}</td>
    </>
  );
}

/** Header of the bounds column, naming the bound type; null when the series has no bounds. */
/**
 * How many areas the indicator covers and how many have a value in the shown period (P-FS-10). The
 * areas covered are counted over the loaded shards, so while older years are held or still loading the
 * note says it counts those years only, never the indicator's whole coverage (M3-01).
 */
function CoverageNote({ cover, complete }: { cover: Coverage; complete: boolean }) {
  const { t, lang } = useLang();
  const n = (v: number) => formatNumber(v, lang);
  const parts: string[] = [t(complete ? 'indicator.coverage.numeric' : 'indicator.coverage.numericLoaded', { n: n(cover.numeric), covered: n(cover.covered) })];
  if (cover.censored > 0) parts.push(t('indicator.coverage.censored', { n: n(cover.censored) }));
  if (cover.noValue > 0) parts.push(t('indicator.coverage.noValue', { n: n(cover.noValue) }));
  if (cover.notReported > 0) parts.push(t('indicator.coverage.notReported', { n: n(cover.notReported) }));
  return (
    <p className="indicator__coverage" data-testid="coverage">
      {parts.join(' ')}
    </p>
  );
}

/** What the bounds are: a survey confidence interval and a model's range are not the same (R-STAT-01). */
function BoundsNote({ series, shown }: { series: Series; shown: readonly Observation[] }) {
  const { t, lang } = useLang();
  if (!series.uncertainty_type) return null;
  const level = boundsLevel(shown);
  const type = series.uncertainty_type;
  const what = type === 'confidence_interval' || type === 'model_bounds' ? t(`indicator.boundsNote.${type}`) : t('indicator.boundsNote.other', { type: t(`indicator.boundsType.${type}`) });
  const levelText =
    level === null ? t('indicator.boundsNote.levelUnknown') : level === 'mixed' ? t('indicator.boundsNote.levelMixed') : t('indicator.boundsNote.level', { level: formatNumber(level * 100, lang) });
  return (
    <p className="indicator__note" data-testid="bounds-note">
      {what} {levelText}
    </p>
  );
}

function boundsHeader(series: Series, t: T): string | null {
  return series.uncertainty_type ? t('indicator.columns.bounds', { type: t(`indicator.boundsType.${series.uncertainty_type}`) }) : null;
}

interface TableSectionProps {
  release: LoadedRelease;
  series: Series;
  shown: Observation[];
  caption: string;
  unit: string;
  onSelect: (geoId: string) => void;
  selected?: string | null;
  selectLabel?: (name: string) => string;
}

export function TableSection({ release, series, shown, caption, unit, onSelect, selected, selectLabel }: TableSectionProps) {
  const { t, lang } = useLang();
  const id = useId();
  const [filter, setFilter] = useState<AreaFilter>('areas');
  const rows = useMemo(() => tableRows(shown, filter, release.geoById, compareNames(lang), (g) => g.label[lang]), [shown, filter, release, lang]);
  const bounds = boundsHeader(series, t);
  const ranks = useMemo(() => rankInfo(series, shown, release.geoById), [series, shown, release]);
  const showRanks = ranks !== null && filter === 'areas';
  const nameOf = useCallback((r: { geography: Geography }) => r.geography.label[lang], [lang]);
  const win = useTableWindow(rows, nameOf);
  // Bars (UX-08): only in a ranking table, scaled to the largest number of the whole table, so filtering and
  // "Show all" never change them. One series is one unit; a negative number or a mixed-unit table gets none
  // (`barShares`). A row without a number (missing, or a censored string) gets no bar and keeps its text.
  const bars = useMemo(() => {
    if (!showRanks) return null;
    const shares = barShares(rows.map((r) => ({ value: hasNumber(r.observation) ? r.observation.numeric_value : null, unit: series.unit.code })));
    return shares ? new Map(rows.map((r, i) => [r.geography.geo_id, shares[i] ?? null])) : null;
  }, [rows, showRanks, series]);
  return (
    <section aria-labelledby={`${id}-heading`} className="indicator__table">
      <h2 id={`${id}-heading`}>{t('indicator.tableHeading')}</h2>
      <fieldset className="indicator__filter">
        <legend>{t('indicator.filterLabel')}</legend>
        {(['areas', 'aggregates'] as const).map((f) => (
          <label key={f}>
            <input type="radio" name={`${id}-filter`} value={f} checked={filter === f} onChange={() => setFilter(f)} /> {t(`indicator.filter.${f}`)}
          </label>
        ))}
      </fieldset>
      <BoundsNote series={series} shown={shown} />
      {rows.length > 0 && <TableTools win={win} controls={`${id}-scroll`} />}
      {rows.length === 0 ? (
        <p>{t('indicator.noRows')}</p>
      ) : win.matched.length === 0 ? (
        <TableEmpty query={win.query} />
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={`${id}-caption`} id={`${id}-scroll`}>
          <table data-testid="values-table">
            <caption id={`${id}-caption`}>{caption}</caption>
            <thead>
              <tr>
                {showRanks && (
                  <th scope="col" className="num">
                    {t('indicator.rank.column')}
                  </th>
                )}
                <th scope="col">{t('indicator.columns.area')}</th>
                <th scope="col">{t('indicator.columns.period')}</th>
                <th scope="col" className="num">
                  {t('indicator.columns.value', { unit })}
                </th>
                {bounds && (
                  <th scope="col" className="num">
                    {bounds}
                  </th>
                )}
                <th scope="col">{t('indicator.columns.status')}</th>
                <th scope="col">{t('indicator.columns.flags')}</th>
              </tr>
            </thead>
            <tbody>
              {win.visible.map(({ observation: o, geography: g }) => {
                const p = release.periodById.get(o.period_id);
                const rank = ranks?.ranks.get(g.geo_id);
                const share = bars?.get(g.geo_id) ?? null;
                return (
                  <tr key={g.geo_id} data-geo={g.geo_id} aria-current={selected === g.geo_id ? 'true' : undefined}>
                    {showRanks && (
                      <td className="num" data-testid="rank-cell">
                        {rank ? (rank.tied ? t('indicator.rank.tied', { rank: rank.rank }) : rank.rank) : t('indicator.rank.none')}
                      </td>
                    )}
                    <th scope="row">
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => onSelect(g.geo_id)}
                        aria-label={selectLabel?.(g.label[lang]) ?? t('indicator.selectArea', { name: g.label[lang] })}
                        aria-pressed={selected === undefined ? undefined : selected === g.geo_id}
                      >
                        {g.label[lang]}
                      </button>
                    </th>
                    <td>{p ? periodText(p, lang, t) : o.period_id}</td>
                    <td className="num">
                      {formatObservationValue(o, lang, '', { digits: series.display_precision })}
                      {share !== null && <TableBar share={share} />}
                    </td>
                    {bounds && <td className="num">{boundsText(o, series, lang, t)}</td>}
                    <StatusCells o={o} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {ranks && (
        <p className="indicator__note" data-testid="rank-note">
          {filter === 'areas'
            ? [t('indicator.rank.note'), ranks.withoutNumber > 0 ? t('indicator.rank.withoutNumber', { n: formatNumber(ranks.withoutNumber, lang) }) : null, t('indicator.rank.aggregates')]
                .filter(Boolean)
                .join(' ')
            : t('indicator.rank.aggregates')}
        </p>
      )}
    </section>
  );
}

interface TrendSectionProps {
  release: LoadedRelease;
  series: Series;
  observations: Observation[];
  /** False while older shards are loading: the trend waits for every period. */
  complete: boolean;
  /** Low-bandwidth mode holds the older shards: the trend offers to load them. */
  held: { earlier: EarlierShards; onLoad: () => void } | null;
  geography: Geography;
  scheme: 'light' | 'dark';
  onClear: () => void;
  growth: boolean;
}

function TrendSection({ release, series, observations, complete, held, geography, scheme, onClear, growth }: TrendSectionProps) {
  const { t, lang } = useLang();
  const chartBox = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => trend(observations, geography.geo_id, release.periodById), [observations, geography, release]);
  const points: TrendPoint[] = useMemo(
    () => rows.map((r) => ({ label: r.period.label[lang], value: hasNumber(r.observation) ? r.observation.numeric_value : null, band: band(r.observation) })),
    [rows, lang],
  );
  const byLabel = useMemo(() => new Map(rows.map((r) => [r.period.label[lang], r.observation])), [rows, lang]);
  const bounds = boundsHeader(series, t);
  const formatValue = useCallback(
    (p: TrendPoint) => {
      const o = byLabel.get(p.label);
      const value = formatObservationValue(o, lang, series.unit.code, { digits: series.display_precision });
      return bounds && o && (o.lower_bound !== null || o.upper_bound !== null || o.bound_qualifiers) ? `${value} (${boundsText(o, series, lang, t)})` : value;
    },
    [byLabel, lang, series, bounds, t],
  );
  const formatAxis = useCallback((v: number) => formatCompact(v, lang), [lang]);
  const area = geography.label[lang];
  const unit = series.unit.label[lang];
  const showsBand = series.uncertainty_type !== null && hasBounds(rows.map((r) => r.observation));
  return (
    <section aria-labelledby="ind-trend" className="indicator__trend" data-testid="trend">
      <h2 id="ind-trend">{t('indicator.trendHeading', { series: series.label[lang], area })}</h2>
      <button type="button" onClick={onClear} data-testid="clear-selection">
        {t('indicator.clearSelection')}
      </button>
      {!complete && held ? (
        <EarlierHeld earlier={held.earlier} onLoad={held.onLoad} place="trend" meteorological={isTemperatureAnomaly(series)} />
      ) : !complete ? (
        <LoadingRegion shape="chart" label={t('indicator.trendLoading')} data-testid="trend-loading" />
      ) : rows.length === 0 ? (
        <StateMessage kind="empty" data-testid="trend-empty">
          {t('indicator.trendEmpty', { area })}
        </StateMessage>
      ) : (
        <>
          {points.some((p) => p.value !== null) && (
            <>
              <div ref={chartBox}>
                <TrendChart points={points} formatValue={formatValue} formatAxis={formatAxis} scheme={scheme} loading={t('indicator.trendLoading')} />
              </div>
              <ImageExportButtons
                kind="chart"
                testIdPrefix="export-trend"
                onExport={async (format) => {
                  const { exportChartImage } = await import('../exportImage');
                  const firstP = rows[0]?.period.label[lang] ?? '';
                  const lastP = rows.at(-1)?.period.label[lang] ?? '';
                  const periodSpan = firstP && lastP && firstP !== lastP ? `${firstP}–${lastP}` : firstP;
                  const captionLines = buildSeriesCaptionLines({
                    kind: 'chart',
                    release,
                    seriesList: [series],
                    title: `${series.label[lang]} — ${area}`,
                    periods: periodSpan,
                    observedSourceIds: new Set(rows.map((r) => r.observation.source_release_id)),
                    lang,
                    t,
                  });
                  await exportChartImage({
                    container: chartBox.current,
                    format,
                    fileName: imageFileName(release.pointer.release_id, release.manifest.synthetic, `${series.series_id}_${geography.geo_id}_trend`, format),
                    title: t('indicator.trendHeading', { series: series.label[lang], area }),
                    subtitle: unit,
                    scheme,
                    captionLines,
                  });
                }}
              />
            </>
          )}
          {growth && <GrowthNote rows={rows} />}
          {showsBand && series.uncertainty_type && <p data-testid="trend-band-note">{t('indicator.trendBand', { type: t(`indicator.boundsType.${series.uncertainty_type}`) })}</p>}
          <details>
            <summary>{t('indicator.trendTable')}</summary>
            <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="ind-trend-caption">
              <table data-testid="trend-table">
                <caption id="ind-trend-caption">{t('indicator.trendCaption', { series: series.label[lang], area, unit })}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('indicator.columns.period')}</th>
                    <th scope="col" className="num">
                      {t('indicator.columns.value', { unit })}
                    </th>
                    {bounds && (
                      <th scope="col" className="num">
                        {bounds}
                      </th>
                    )}
                    <th scope="col">{t('indicator.columns.status')}</th>
                    <th scope="col">{t('indicator.columns.flags')}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...rows].reverse().map(({ observation: o, period: p }) => (
                    <tr key={p.period_id}>
                      <th scope="row">{periodText(p, lang, t)}</th>
                      <td className="num">{formatObservationValue(o, lang, '', { digits: series.display_precision })}</td>
                      {bounds && <td className="num">{boundsText(o, series, lang, t)}</td>}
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

/** Compound annual growth of the trend with its missing years (M3-06, P-TR-08); nothing for non-annual series. */
function GrowthNote({ rows }: { rows: readonly { observation: Observation; period: Period }[] }) {
  const { t, lang } = useLang();
  const g = useMemo(() => growthOf(rows), [rows]);
  if (!g || g.start === null || g.end === null) return null;
  return (
    <p data-testid="trend-growth">
      {g.rate === null
        ? t('indicator.growth.none')
        : `${t('indicator.growth.rate', { start: g.start, end: g.end, rate: formatPercent(g.rate, lang, { digits: 1 }) })} ${
            g.missing ? t('indicator.growth.missing', { count: g.missing }) : t('indicator.growth.complete')
          }`}
    </p>
  );
}
