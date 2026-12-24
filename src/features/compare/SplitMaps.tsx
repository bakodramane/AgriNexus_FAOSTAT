import { useCallback, useEffect, useMemo, useState } from 'react';
import { africaIncludes, type AvailablePreset, type BoundaryFeature, buildViewMetadataJson, type Camera, type ExportLegendSwatch, imageFileName, type MapProjection, type Observation, type Period, pinnedShareHash, safeFileName, type Series, type SplitMapState, lowBandwidthOn } from '@/core';
import { type LoadedGeometry, type LoadedRelease, useGeometry, useSeries } from '@/data';
import { CameraSync, classColours, type ColourScheme, divergingColours, GeoMap, Legend, type MapCamera, type MapSide, MAX_CLASSES, PALETTES, useColourScheme } from '@/geo';
import { compareNames, DEVELOPER_NAME, formatObservationValue, LANGS, useLang } from '@/i18n';
import { buildSeriesCaptionLines, ChangeSection, choosePeriod, ClimateMethod, downloadText, ImageExportButtons, isTemperatureAnomaly, mapClasses, mapFills, moduleSeries, periodText, periodsWithValues, rangeLabels, releaseFixedClasses, ReproducePanel, resolveSeriesSources, saveDataRequested, TableSection, unmappedAreas, StateMessage } from '@/ui';
import type { CompareProps } from './CompareModule';
import { commonMapPeriods, splitMapComparison, temperatureYieldPeriods } from './model';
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
  preset?: AvailablePreset;
}

const EMPTY: Observation[] = [];

export function SplitMaps({ release, view, update, split, left, right, groups, preset }: SplitProps) {
  const { t, lang, fixedT } = useLang();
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
  const africa = preset?.africa === true;
  const inRegion = (id: string) => !africa || africaIncludes(release.geoById.get(id));
  const restrictObservations = useCallback((rows: Observation[] | null) => africa
    ? (rows ?? EMPTY).filter((o) => africaIncludes(release.geoById.get(o.geo_id)))
    : rows ?? EMPTY, [africa, release]);
  const leftObs = useMemo(() => restrictObservations(leftData.observations), [leftData.observations, restrictObservations]);
  const rightObs = useMemo(() => sameSeries ? leftObs : restrictObservations(rightData.observations), [rightData.observations, restrictObservations, sameSeries, leftObs]);
  const leftPeriods = useMemo(() => periodsWithValues(leftObs, release.geoById, release.periodById), [leftObs, release]);
  const rightPeriods = useMemo(() => periodsWithValues(rightObs, release.geoById, release.periodById), [rightObs, release]);
  const common = useMemo(() => commonMapPeriods(leftPeriods, rightPeriods), [leftPeriods, rightPeriods]);
  const byYear = preset?.kind === 'temperature-yield';
  const paired = useMemo(() => byYear ? temperatureYieldPeriods(leftPeriods, rightPeriods) : [], [byYear, leftPeriods, rightPeriods]);
  const fromId = preset?.from;
  const from = fromId ? release.periodById.get(fromId) : undefined;
  const afterStart = (periods: Period[]) => from ? periods.filter((p) => p.start > from.end) : periods;
  const selectableLeft = afterStart(linked ? byYear ? paired.map((p) => p.yieldPeriod) : common : leftPeriods);
  const selectableRight = afterStart(linked ? byYear ? paired.map((p) => p.temperaturePeriod) : common : rightPeriods);
  const pairedRequest = byYear ? paired.find((p) => p.temperaturePeriod.period_id === view.period)?.yieldPeriod.period_id : undefined;
  const leftChoice = choosePeriod(pairedRequest ?? view.period, selectableLeft);
  const rightRequested = split.period ?? preset?.rightPeriod ?? null;
  const independentRight = choosePeriod(rightRequested, selectableRight);
  const rightChoice = linked
    ? byYear ? { period: paired.find((p) => p.yieldPeriod === leftChoice.period)?.temperaturePeriod ?? null, unavailable: null } : leftChoice
    : preset?.kind === 'two-years' && independentRight.unavailable ? { period: null, unavailable: independentRight.unavailable } : independentRight;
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
        period: linked ? rightChoice.period?.period_id ?? null : null,
        geography: linked ? view.geography : null,
        camera: linked ? view.camera : null,
      },
    });
  };
  const setPeriod = (side: MapSide, period: string) => {
    const pairedPeriod = linked && byYear && side === 'right'
      ? paired.find((p) => p.temperaturePeriod.period_id === period)?.yieldPeriod.period_id : undefined;
    update(linked || side === 'left' ? { period: pairedPeriod ?? period } : { splitMap: { ...split, period } });
  };
  const setArea = (side: MapSide, geography: string | null) => {
    if (geography && !inRegion(geography)) return;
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
  const loadedGeometry = useMemo(() => {
    const original = geometry.geometry;
    if (!original || !africa) return original;
    const features = original.collection.features.filter((f) => africaIncludes(release.geoById.get(f.properties.geo_id ?? '')));
    return { ...original, collection: { ...original.collection, features } };
  }, [geometry.geometry, africa, release]);
  const loaded = ready && !failed && !blocked;
  const timeframe = (side: MapSide, periods: Period[], choice: typeof leftChoice) => (
    <div>
      {periods.length > 0 && (
        <label>
          {t('compare.maps.period', { side: t(`compare.maps.side.${side}`) })}{' '}
          <select value={choice.period?.period_id ?? ''} data-testid={`split-period-${side}`} onChange={(e) => setPeriod(side, e.target.value)}>
            {!choice.period && <option value="" disabled>{t('compare.choose')}</option>}
            {periods.map((p) => <option key={p.period_id} value={p.period_id}>{periodText(p, lang, t)}</option>)}
          </select>
        </label>
      )}
      {!choice.period && !linked && <p>{choice.unavailable && preset?.kind === 'two-years'
        ? t('climate.presets.unavailablePeriod', { year: choice.unavailable }) : t('compare.maps.noPeriods')}</p>}
      {choice.period && choice.unavailable && (
        <StateMessage kind="empty" role="status">{t('indicator.periodUnavailable', { period: release.periodById.get(choice.unavailable)?.label[lang] ?? choice.unavailable, shown: choice.period.label[lang] })}</StateMessage>
      )}
    </div>
  );
  const picker = (side: MapSide, series: Series) => (
    <label>
      {t('compare.maps.indicator', { side: t(`compare.maps.side.${side}`) })}{' '}
      <select value={series.series_id} data-testid={`split-series-${side}`}
        onChange={(e) => update({
          ...(side === 'left' ? { indicator: e.target.value, splitMap: split } : { splitMap: { ...split, indicator: e.target.value } }),
          ...(!preset ? {} : { preset: null, changeFrom: null }),
        })}>
        {groups.map((group) => (
          <optgroup key={group.module} label={t(`modules.${group.module}`)}>
            {group.series.map((s) => {
              const label = s.label[lang];
              const suffix = t('climate.experimentalSuffix');
              return (
                <option key={s.series_id} value={s.series_id}>
                  {group.module === 'climate' && s.status === 'experimental' && !label.endsWith(suffix) ? `${label} ${suffix}` : label}
                </option>
              );
            })}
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
      {failed && <StateMessage kind="error" role="alert">{t('compare.error')}</StateMessage>}
      {geometry.status === 'error' && <StateMessage kind="error" role="status">{t(`data.errors.${geometry.error}`)}</StateMessage>}
      {!ready && !blocked && !failed && <p role="status">{t('data.loading')}</p>}
      {byYear && <p>{t('climate.presets.alignment')}</p>}
      {loaded && linked && selectableLeft.length === 0 && <StateMessage kind="empty" role="status">{t('compare.maps.noCommon')}</StateMessage>}
      {loaded && !shared && !from && (!linked || selectableLeft.length > 0) && <p>{t('compare.maps.independent')}</p>}
      <div className="split-maps__panes">
        {(['left', 'right'] as const).map((side) => {
          const first = side === 'left';
          const series = first ? left : right;
          const choice = first ? leftChoice : rightChoice;
          const periods = first ? leftPeriods : rightPeriods;
          const picked = linked || first ? view.geography : split.geography;
          const geography = picked && inRegion(picked) ? picked : null;
          const title = t(`compare.maps.side.${side}`);
          const observations = first ? leftObs : rightObs;
          const hasStart = from && periods.some((p) => p.period_id === from.period_id);
          const showChange = preset?.kind === 'change';
          return (
            <section key={side} aria-label={title} className="split-maps__pane">
              <h2>{title}</h2>
              {picker(side, series)}
              <ClimateMethod series={series} />
              {series.status === 'experimental' && <p>{t('climate.experimental')}</p>}
              {loaded && timeframe(side, first ? selectableLeft : selectableRight, choice)}
              {loaded && showChange && !hasStart && fromId && <StateMessage kind="empty" role="status">{t('climate.presets.unavailableStart', { year: fromId })}</StateMessage>}
              {loaded && showChange && choice.period && from && hasStart && (
                <ChangeSection release={release} series={series} observations={observations} from={from} to={choice.period}
                  fromText={periodText(from, lang, t)} toText={periodText(choice.period, lang, t)} geometry={loadedGeometry}
                  geometryError={null} scheme={scheme} lite={lite} camera={sideCamera(side)} view={{ ...view, geography }}
                  update={(patch) => setArea(side, patch.geography ?? null)} />
              )}
              {loaded && !showChange && choice.period && (
                <MapPane side={side} series={series} observations={observations} release={release}
                  geometry={loadedGeometry} period={choice.period} geography={geography} scheme={scheme}
                  onSelect={(id) => setArea(side, id)} camera={sideCamera(side)} lite={lite}
                  legend={shared ? first ? 'shared' : null : 'independent'}
                  projection={view.projection} onProjectionChange={(projection) => update({ projection }, 'replace')}
                  title={title} />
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
      <ReproducePanel
        release={release}
        view={view}
        update={update}
        seriesList={[left, right]}
        observedSourceIds={new Set([...leftObs, ...rightObs].map((o) => o.source_release_id))}
        downloads={[
          {
            id: 'split-metadata-json',
            label: t('reproduce.downloadMetadataJson'),
            onClick: () => {
              const disclaimer = Object.fromEntries(LANGS.map((l) => [l, fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })])) as { en: string; fr: string };
              const meta = buildViewMetadataJson({
                viewType: 'compare_split_maps',
                release: { manifest: release.manifest, manifestSha256: release.pointer.manifest_sha256 },
                shareHash: pinnedShareHash(view, release.pointer.release_id),
                series: [left, right],
                sources: resolveSeriesSources(release, [left, right], new Set([...leftObs, ...rightObs].map((o) => o.source_release_id))),
                filters: { left: left.series_id, right: right.series_id, linked, left_period: leftChoice.period?.period_id ?? null, right_period: rightChoice.period?.period_id ?? null },
                transformations: ['synchronised_split_maps', ...(byYear ? ['d117_yield_temperature_pairing'] : [])],
                boundaries: loadedGeometry?.record ?? null,
                disclaimer,
                exportedAt: new Date().toISOString(),
              });
              const suffix = release.manifest.synthetic ? '_SYNTHETIC' : '';
              downloadText(`${safeFileName(`agrinexus_${release.pointer.release_id}_split_maps_metadata${suffix}`)}.json`, `${JSON.stringify(meta, null, 2)}\n`, 'application/json');
            },
          },
        ]}
      />
    </div>
  );
}

interface PaneProps {
  side: MapSide;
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
  projection: MapProjection;
  onProjectionChange: (projection: MapProjection) => void;
  title: string;
}

function MapPane({ side, series, observations, release, geometry, period, geography, scheme, onSelect, camera, lite, legend, projection, onProjectionChange, title }: PaneProps) {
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
      {geometry && (
        <>
          <GeoMap collection={geometry.collection} colours={colours} fills={fills} scheme={scheme}
            selected={geography} onSelect={onSelect} describe={describe} label={caption} startSimple={lite} camera={camera}
            projection={projection} onProjectionChange={onProjectionChange} />
          <ImageExportButtons
            kind="map"
            testIdPrefix={`export-split-${side}`}
            onExport={async (format) => {
              const { exportMapImage } = await import('@/ui/exportImage');
              const exportColours = classes.diverging ? divergingColours(classes.count, 'light') : classColours(classes.count, 'light');
              const hasDisputed = geometry.collection.features.some((f) => f.properties.treatment === 'disputed_no_value');
              const swatches: ExportLegendSwatch[] = [
                ...rangeLabels(classes, lang, t).map((lbl, idx) => ({ label: lbl, colour: exportColours[idx] ?? '' })),
                { label: t('map.noData'), colour: PALETTES.light.noData },
                { label: t('map.reported'), hatch: 'reported' as const },
                ...(hasDisputed ? [{ label: t('map.disputed'), hatch: 'disputed' as const }] : []),
              ];
              const captionLines = buildSeriesCaptionLines({
                kind: 'map',
                release,
                seriesList: [series],
                periods: periodText(period, lang, t),
                observedSourceIds: new Set(shown.map((o) => o.source_release_id)),
                geometry,
                lang,
                t,
              });
              await exportMapImage({
                format,
                fileName: imageFileName(release.pointer.release_id, release.manifest.synthetic, `${series.series_id}_${period.period_id}_${side}`, format),
                collection: geometry.collection,
                fills,
                colours: exportColours,
                scheme: 'light',
                selected: geography,
                title: caption,
                subtitle: series.unit.label[lang],
                legend: { title: series.unit.label[lang], swatches },
                captionLines,
              });
            }}
          />
        </>
      )}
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
