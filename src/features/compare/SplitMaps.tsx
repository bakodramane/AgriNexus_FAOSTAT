import { useEffect, useMemo, useState } from 'react';
import { type BoundaryFeature, type Camera, type Observation, type Period, type Series, type SplitMapState, lowBandwidthOn } from '@/core';
import { type LoadedGeometry, type LoadedRelease, useGeometry, useSeries } from '@/data';
import { CameraSync, classColours, type ColourScheme, divergingColours, GeoMap, Legend, type MapCamera, type MapSide, MAX_CLASSES, useColourScheme } from '@/geo';
import { compareNames, formatObservationValue, useLang } from '@/i18n';
import { choosePeriod, ClimateMethod, isTemperatureAnomaly, mapClasses, mapFills, moduleSeries, periodText, periodsWithValues, rangeLabels, releaseFixedClasses, saveDataRequested, TableSection, unmappedAreas } from '@/ui';
import type { CompareProps } from './CompareModule';
import { commonMapPeriods, splitMapComparison } from './model';
import './split-maps.css';

export function mapSeriesGroups(series: readonly Series[]) {
  const seen = new Set<string>();
  return (['agriculture', 'food_security', 'trade', 'climate'] as const).map((module) => ({
    module: module === 'food_security' ? 'food-security' as const : module,
    series: moduleSeries(series, module).filter((s) => s.map_eligible && !seen.has(s.series_id) && seen.add(s.series_id)),
  })).filter((group) => group.series.length > 0);
}

interface SplitProps extends CompareProps {
  release: LoadedRelease;
  split: SplitMapState;
  left: Series;
  right: Series;
  groups: ReturnType<typeof mapSeriesGroups>;
}

const EMPTY: Observation[] = [];

export function SplitMaps({ release, view, update, split, left, right, groups }: SplitProps) {
  const { t, lang } = useLang();
  const scheme = useColourScheme();
  const { linked } = split;
  const [sync] = useState(() => new CameraSync(linked));
  const comparison = splitMapComparison(left, right);
  const blocked = comparison.kind === 'blocked';
  const sameSeries = left.series_id === right.series_id;
  const leftData = useSeries(blocked ? null : left.series_id);
  const otherData = useSeries(blocked || sameSeries ? null : right.series_id);
  const rightData = sameSeries ? leftData : otherData;
  const geometry = useGeometry(!blocked);
  const leftObs = leftData.observations ?? EMPTY;
  const rightObs = rightData.observations ?? EMPTY;
  const leftPeriods = useMemo(() => periodsWithValues(leftObs, release.geoById, release.periodById), [leftObs, release]);
  const rightPeriods = useMemo(() => periodsWithValues(rightObs, release.geoById, release.periodById), [rightObs, release]);
  const common = useMemo(() => commonMapPeriods(leftPeriods, rightPeriods), [leftPeriods, rightPeriods]);
  const leftChoice = choosePeriod(view.period, linked ? common : leftPeriods);
  const rightChoice = linked ? leftChoice : choosePeriod(split.period, rightPeriods);
  const ready = leftData.status === 'ready' && rightData.status === 'ready';
  const failed = leftData.status === 'error' || rightData.status === 'error';
  const lite = lowBandwidthOn(view, saveDataRequested());

  useEffect(() => {
    sync.setLinked(linked);
  }, [sync, linked]);

  const toggleLink = () => {
    sync.setLinked(!linked);
    if (!linked) sync.alignTo('left');
    const period = leftChoice.period?.period_id ?? null;
    update({
      period: linked ? period ?? view.period : view.period,
      splitMap: {
        ...split,
        linked: !linked,
        period: linked ? period : null,
        geography: linked ? view.geography : null,
        camera: linked ? view.camera : null,
      },
    });
  };
  const setPeriod = (side: MapSide, period: string) => {
    update(linked || side === 'left' ? { period } : { splitMap: { ...split, period } });
  };
  const setArea = (side: MapSide, geography: string | null) => {
    update(linked || side === 'left' ? { geography } : { splitMap: { ...split, geography } });
  };
  const setCamera = (side: MapSide, camera: Camera) => {
    update(linked || side === 'left' ? { camera } : { splitMap: { ...split, camera } }, 'replace');
  };
  const sideCamera = (side: MapSide): MapCamera => ({
    side, sync, view: linked || side === 'left' ? view.camera : split.camera,
    onChange: (camera) => setCamera(side, camera),
  });
  const shared = comparison.kind === 'shared_scale';
  const loadedGeometry = geometry.status === 'ready' ? geometry.geometry : null;
  const loaded = ready && !failed && !blocked;
  const timeframe = (side: MapSide, periods: Period[], choice: typeof leftChoice) => (
    <div>
      {periods.length > 0 && (
        <label>
          {t('compare.maps.period', { side: t(`compare.maps.side.${side}`) })}{' '}
          <select value={choice.period?.period_id ?? ''} data-testid={`split-period-${side}`} onChange={(e) => setPeriod(side, e.target.value)}>
            {periods.map((p) => <option key={p.period_id} value={p.period_id}>{periodText(p, lang, t)}</option>)}
          </select>
        </label>
      )}
      {!choice.period && !linked && <p>{t('compare.maps.noPeriods')}</p>}
      {choice.period && choice.unavailable && (
        <p role="status">{t('indicator.periodUnavailable', { period: release.periodById.get(choice.unavailable)?.label[lang] ?? choice.unavailable, shown: choice.period.label[lang] })}</p>
      )}
    </div>
  );
  const picker = (side: MapSide, series: Series) => (
    <label>
      {t('compare.maps.indicator', { side: t(`compare.maps.side.${side}`) })}{' '}
      <select value={series.series_id} data-testid={`split-series-${side}`}
        onChange={(e) => update(side === 'left' ? { indicator: e.target.value } : { splitMap: { ...split, indicator: e.target.value } })}>
        {groups.map((group) => (
          <optgroup key={group.module} label={t(`modules.${group.module}`)}>
            {group.series.map((s) => <option key={s.series_id} value={s.series_id}>{s.label[lang]}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  );

  return (
    <div className="indicator split-maps" data-testid="split-maps">
      <div className="indicator__buttons">
        <button type="button" onClick={toggleLink} data-testid="split-link">{t(linked ? 'compare.maps.unlink' : 'compare.maps.link')}</button>
      </div>
      <p role="status">{t(linked ? 'compare.maps.linked' : 'compare.maps.unlinked')}</p>
      {blocked && <p role="alert" data-testid="split-blocked">{t(`compare.maps.blocked.${comparison.reason}`)}</p>}
      {failed && <p role="alert">{t('compare.error')}</p>}
      {geometry.status === 'error' && <p role="status">{t(`data.errors.${geometry.error}`)}</p>}
      {!ready && !blocked && !failed && <p role="status">{t('data.loading')}</p>}
      {loaded && linked && common.length === 0 && <p role="status">{t('compare.maps.noCommon')}</p>}
      {loaded && !shared && (!linked || common.length > 0) && <p>{t('compare.maps.independent')}</p>}
      <div className="split-maps__panes">
        {(['left', 'right'] as const).map((side) => {
          const first = side === 'left';
          const series = first ? left : right;
          const choice = first ? leftChoice : rightChoice;
          const geography = linked || first ? view.geography : split.geography;
          const title = t(`compare.maps.side.${side}`);
          return (
            <section key={side} aria-label={title} className="split-maps__pane">
              <h2>{title}</h2>
              {picker(side, series)}
              <ClimateMethod series={series} />
              {series.status === 'experimental' && <p>{t('climate.experimental')}</p>}
              {loaded && timeframe(side, linked ? common : first ? leftPeriods : rightPeriods, choice)}
              {loaded && choice.period && (
                <MapPane series={series} observations={first ? leftObs : rightObs} release={release}
                  geometry={loadedGeometry} period={choice.period} geography={geography} scheme={scheme}
                  onSelect={(id) => setArea(side, id)} camera={sideCamera(side)} lite={lite}
                  legend={shared ? first ? 'shared' : null : 'independent'} title={title} />
              )}
            </section>
          );
        })}
      </div>
      {loadedGeometry && loaded && (leftChoice.period || rightChoice.period) && (
        <div className="geo-credits">
          <p>{t('map.boundaries', { attribution: loadedGeometry.record.attribution[lang] })}</p>
          <p>{loadedGeometry.record.disclaimer[lang]}</p>
        </div>
      )}
    </div>
  );
}

interface PaneProps {
  series: Series;
  observations: Observation[];
  release: LoadedRelease;
  geometry: LoadedGeometry | null;
  period: Period;
  geography: string | null;
  scheme: ColourScheme;
  onSelect: (id: string | null) => void;
  camera: MapCamera;
  lite: boolean;
  legend: 'shared' | 'independent' | null;
  title: string;
}

function MapPane({ series, observations, release, geometry, period, geography, scheme, onSelect, camera, lite, legend, title }: PaneProps) {
  const { t, lang } = useLang();
  const shown = useMemo(() => observations.filter((o) => o.period_id === period.period_id), [observations, period]);
  const byGeo = useMemo(() => new Map(shown.map((o) => [o.geo_id, o])), [shown]);
  const classes = useMemo(() => releaseFixedClasses(series, MAX_CLASSES)
    ?? mapClasses(observations, [], 'fixed', release.geoById, MAX_CLASSES, isTemperatureAnomaly(series)), [series, observations, release]);
  const colours = useMemo(() => classes.diverging ? divergingColours(classes.count, scheme) : classColours(classes.count, scheme), [classes, scheme]);
  const fills = useMemo(() => mapFills(shown, classes, release.geoById), [shown, classes, release]);
  const unmapped = geometry ? unmappedAreas(shown, geometry.mapped, release.geoById) : [];
  const selected = geography ? release.geoById.get(geography) : undefined;
  const describe = ({ properties }: BoundaryFeature): string => {
    const name = (properties.geo_id ? release.geoById.get(properties.geo_id)?.label[lang] : undefined)
      ?? properties.name?.[lang] ?? t('map.unnamed');
    if (properties.treatment === 'disputed_no_value') return t('map.tooltip.disputed', { name });
    const o = properties.geo_id ? byGeo.get(properties.geo_id) : undefined;
    return o ? t('map.tooltip.value', { name, value: formatObservationValue(o, lang, series.unit.code, { digits: series.display_precision }) })
      : t('map.tooltip.noData', { name });
  };
  const caption = t('compare.maps.caption', { side: title, series: series.label[lang], period: periodText(period, lang, t) });
  return (
    <>
      {geometry && <GeoMap collection={geometry.collection} colours={colours} fills={fills} scheme={scheme}
        selected={geography} onSelect={onSelect} describe={describe} label={caption} startSimple={lite} camera={camera} />}
      {selected && (
        <p data-testid="split-selected">{t('compare.maps.selected', { area: selected.label[lang] })}{' '}
          <button type="button" onClick={() => onSelect(null)}>{t('indicator.clearSelection')}</button>
        </p>
      )}
      {legend && geometry && (
        <Legend title={legend === 'shared' ? t('compare.maps.sharedLegend', { unit: series.unit.label[lang] }) : series.unit.label[lang]}
          classes={rangeLabels(classes, lang, t).map((label, index) => ({ label, colour: colours[index] ?? '' }))}
          scheme={scheme} noData={t('map.noData')}
          reported={t('map.reported')}
          disputed={geometry.collection.features.some((f) => f.properties.treatment === 'disputed_no_value') ? t('map.disputed') : null} />
      )}
      {unmapped.length > 0 && <p>{t('indicator.unmapped', { names: unmapped.map((g) => g.label[lang]).sort(compareNames(lang)).join(', ') })}</p>}
      <details>
        <summary>{t('compare.maps.table', { side: title })}</summary>
        <TableSection release={release} series={series} shown={shown} caption={caption} unit={series.unit.label[lang]}
          onSelect={onSelect} selected={geography} selectLabel={(area) => t('compare.maps.select', { area })} />
      </details>
    </>
  );
}
