// Compare module (M2-10; R-UX-02, P-AG-08). One indicator for 2 to 5 areas, held in the global view
// state and the link (`cmp=`): aligned trends on one axis and a table of every value with its status.
// The first area picked is the selected area; the second makes the comparison set (core `addToCompare`).
// Ported in idea from Zero Hunger Explorer 57f67c3 `src/features/compare/CompareExplorer.tsx` (trend
// lines, table, CSV) and AgriWorld ee36c4a `src/components/Compare.tsx`; the scatter plot is not ported.
import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import { addToCompare, type Observation, buildViewMetadataJson, CLIMATE_PRESET_PARAMETERS, climatePresetView, COMPARE_MAX, COMPARE_MIN, comparePicks, fixedDimensions, type Geography, imageFileName, pinnedShareHash, removeFromCompare, serialiseHash, type Series, type ViewState } from '@/core';
import { tooltipCell } from '@/ui/chartLabels';
import { type LoadedRelease, useReleaseState, useSeries } from '@/data';
import { useColourScheme } from '@/geo';
import { compareNames, DEVELOPER_NAME, formatNumber, formatObservationValue, LANGS, useLang } from '@/i18n';
import { assignSlots, buildSeriesCaptionLines, chooseSeries, ClimateMethod, ClimatePresetNotes, COMPARE_COLOURS, CompareChart, csvFor, downloadText, exportFileName, ImageExportButtons, isAreaType, ReproducePanel, resolveSeriesSources, themeGroups, StateMessage } from '@/ui';
import { ClimateTrends } from './ClimateTrends';
import { compareGrid, compareGroups, plotted, withoutValues } from './model';
import { ScatterView } from './ScatterView';
import { mapSeriesGroups, SplitMaps } from './SplitMaps';
import { StoriesView } from './StoriesView';

export interface CompareProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function CompareModule({ view, update }: CompareProps) {
  const { release } = useReleaseState();
  const { t } = useLang();
  const groups = useMemo(() => release ? mapSeriesGroups(release.series) : [], [release]);
  const options = useMemo(() => groups.flatMap((group) => group.series), [groups]);
  const allSeries = useMemo(() => release ? compareGroups(release.series).flatMap((g) => g.series) : [], [release]);
  if (!release) return null; // the shell reports loading and errors
  if (view.preset) return <PresetView release={release} groups={groups} view={view} update={update} />;
  const first = chooseSeries(view.indicator, options, 'agriculture');
  const split = view.splitMap;
  const scatter = view.scatter;
  const story = view.story;
  const second = options.find((series) => series.series_id === split?.indicator);
  const scatterDefaultX = first ?? allSeries[0];
  const scatterDefaultY =
    allSeries.find((s) => s.series_id !== scatterDefaultX?.series_id && s.period_frequency === scatterDefaultX?.period_frequency)
    ?? allSeries.find((s) => s.series_id !== scatterDefaultX?.series_id)
    ?? scatterDefaultX;
  return (
    <>
      {(first || scatterDefaultX) && (
        <div className="indicator__buttons">
          {(split || scatter || story) && (
            <button type="button" data-testid="compare-open-trends" onClick={() => update({ splitMap: null, scatter: null, story: null, storyReduction: null })}>
              {t('compare.maps.openTrends')}
            </button>
          )}
          {!split && first && (
            <button
              type="button"
              data-testid="compare-open-split"
              onClick={() => update({
                indicator: first.series_id,
                scatter: null,
                story: null,
                storyReduction: null,
                splitMap: { indicator: first.series_id, linked: true, period: null, geography: null, camera: null },
              })}
            >
              {t('compare.maps.open')}
            </button>
          )}
          {!scatter && scatterDefaultX && scatterDefaultY && (
            <button
              type="button"
              data-testid="compare-open-scatter"
              onClick={() => update({
                splitMap: null,
                period: null,
                story: null,
                storyReduction: null,
                scatter: { x: scatterDefaultX.series_id, y: scatterDefaultY.series_id, alignment: 'strict' },
              })}
            >
              {t('compare.scatter.open')}
            </button>
          )}
          {!story && (
            <button
              type="button"
              data-testid="compare-open-stories"
              onClick={() => update({
                splitMap: null,
                scatter: null,
                story: 'production-trade-food-security',
                storyReduction: null,
              })}
            >
              {t('stories.open')}
            </button>
          )}
        </div>
      )}
      {story ? (
        <StoriesView release={release} view={view} update={update} storyId={story} />
      ) : scatter ? (
        <ScatterView release={release} view={view} update={update} scatter={scatter} />
      ) : split && first && second ? (
        <SplitMaps release={release} view={view} update={update} split={split} left={first} right={second} groups={groups} />
      ) : (
        <Compare release={release} view={view} update={update} />
      )}
      {!story && !scatter && split && (!first || !second) && <StateMessage kind="empty" role="status">{t('compare.maps.unavailable')}</StateMessage>}
    </>
  );
}

function PresetView({ release, groups, view, update }: CompareProps & { release: LoadedRelease; groups: ReturnType<typeof mapSeriesGroups> }) {
  const { t } = useLang();
  const id = view.preset;
  if (!id) return null;
  const preset = CLIMATE_PRESET_PARAMETERS[id];
  const yieldOverride = view.indicator ? release.seriesById.get(view.indicator) : undefined;
  const supportedYield = id === 'yield-temperature' && yieldOverride?.domain === 'QCL' && yieldOverride.element?.code === '5412';
  const left = preset ? release.seriesById.get(supportedYield ? yieldOverride.series_id : preset.left) : undefined;
  const right = preset ? release.seriesById.get(preset.right) : undefined;
  const original = climatePresetView(view, id, view.geography);
  const split = original?.splitMap ? { ...original.splitMap, ...view.splitMap, indicator: original.splitMap.indicator } : null;
  const mapView = view.camera || !original?.camera ? view : { ...view, camera: original.camera };
  const offersTrends = preset?.kind === 'temperature-yield';
  const trends = offersTrends && !view.splitMap;
  const back = serialiseHash({ ...view, module: 'climate', preset: null, splitMap: null, changeFrom: null, indicator: null });
  return (
    <div className="indicator">
      <h2>{t(`climate.presets.${id}.title`)}</h2>
      <ClimatePresetNotes preset={id} />
      <p><a href={back}>{t('climate.presets.back')}</a></p>
      {preset && left && right && offersTrends && (
        <div className="indicator__buttons">
          <button type="button" onClick={() => update({ indicator: left.series_id, splitMap: trends ? split : null })}>
            {t(trends ? 'climate.presets.maps' : 'climate.presets.trends')}
          </button>
        </div>
      )}
      {!preset || !left || !right || !split ? <StateMessage kind={preset ? 'empty' : 'withheld'} role="status">{t(preset ? 'climate.presets.unavailable' : 'climate.presets.quarantined')}</StateMessage>
        : trends ? <ClimateTrends release={release} view={view} update={update} yieldSeries={left} temperature={right} africa={preset.africa === true} />
        : <SplitMaps release={release} view={mapView} update={update} split={split} left={left} right={right} groups={groups} preset={preset} />}
    </div>
  );
}

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

function Compare({ release, view, update }: CompareProps & { release: LoadedRelease }) {
  const { t, lang } = useLang();
  const scheme = useColourScheme();
  const groups = useMemo(() => compareGroups(release.series), [release]);
  const options = useMemo(() => groups.flatMap((g) => g.series), [groups]);
  const series = chooseSeries(view.indicator, options, 'agriculture');
  const picks = comparePicks(view);
  const [adding, setAdding] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  // A colour follows its area while it stays in the comparison (dataviz: colour follows the entity).
  const [slotState, setSlotState] = useState<{ picks: string[]; slots: Map<string, number> }>({ picks: [], slots: new Map() });
  const slots = sameList(slotState.picks, picks) ? slotState.slots : assignSlots(picks, slotState.slots);
  if (!sameList(slotState.picks, picks)) setSlotState({ picks, slots });

  const name = (id: string) => release.geoById.get(id)?.label[lang] ?? id;
  const byName = compareNames(lang);
  const candidates = useMemo(() => {
    const all = [...release.geographies].sort((a, b) => byName(a.label[lang], b.label[lang]));
    return { areas: all.filter((g) => isAreaType(g)), groups: all.filter((g) => !isAreaType(g)) };
  }, [release, lang, byName]);

  const add = () => {
    if (!adding) return;
    const change = addToCompare(view, adding);
    if (!change.ok) {
      setMessage(t(`compare.refused.${change.reason}`, { name: name(adding), max: COMPARE_MAX }));
      return;
    }
    setMessage(null);
    setAdding('');
    update(change.patch);
  };
  const remove = (id: string) => {
    setMessage(null);
    update(removeFromCompare(view, id));
  };
  const colour = (id: string) => COMPARE_COLOURS[scheme][slots.get(id) ?? 0] ?? COMPARE_COLOURS[scheme][0];
  const option = (g: Geography) => (
    <option key={g.geo_id} value={g.geo_id} disabled={picks.includes(g.geo_id)}>
      {g.label[lang]}
    </option>
  );

  if (!series) return <p data-testid="compare-empty">{t('compare.noSeries')}</p>;
  return (
    <div className="indicator" data-testid="compare">
      <p>{t('compare.intro', { min: COMPARE_MIN, max: COMPARE_MAX })}</p>
      <div className="indicator__controls">
        <label>
          {t('indicator.seriesLabel')}{' '}
          <select value={series.series_id} onChange={(e: ChangeEvent<HTMLSelectElement>) => update({ indicator: e.target.value })} data-testid="compare-series">
            {groups.map((g) =>
              themeGroups(g.series, g.module, lang, byName).map((theme) => (
                <optgroup key={`${g.module}:${theme.theme.id}`} label={`${t(`modules.${g.module === 'food_security' ? 'food-security' : g.module}`)}: ${theme.theme.label[lang]}`}>
                  {theme.items.flatMap((item) =>
                    item.series.map((s) => {
                      const label = s.label[lang];
                      const suffix = t('climate.experimentalSuffix');
                      return (
                        <option key={s.series_id} value={s.series_id}>
                          {g.module === 'climate' && s.status === 'experimental' && !label.endsWith(suffix) ? `${label} ${suffix}` : label}
                        </option>
                      );
                    }),
                  )}
                </optgroup>
              )),
            )}
          </select>
        </label>
      </div>
      <fieldset className="indicator__compare-picks">
        <legend>{t('compare.areasLegend', { n: picks.length, max: COMPARE_MAX })}</legend>
        {picks.length > 0 && (
          <ul data-testid="compare-picks">
            {picks.map((id) => (
              <li key={id} data-geo={id}>
                {picks.length >= COMPARE_MIN && <span className="indicator__swatch" style={{ background: colour(id) }} aria-hidden="true" />} {name(id)}{' '}
                <button type="button" onClick={() => remove(id)} aria-label={t('compare.remove', { name: name(id) })}>
                  {t('compare.removeShort')}
                </button>
              </li>
            ))}
          </ul>
        )}
        <label>
          {t('compare.addLabel')}{' '}
          <select value={adding} onChange={(e) => setAdding(e.target.value)} data-testid="compare-add-select" disabled={picks.length >= COMPARE_MAX}>
            <option value="">{t('compare.choose')}</option>
            <optgroup label={t('indicator.filter.areas')}>{candidates.areas.map(option)}</optgroup>
            <optgroup label={t('indicator.filter.aggregates')}>{candidates.groups.map(option)}</optgroup>
          </select>
        </label>{' '}
        <button type="button" onClick={add} disabled={!adding || picks.length >= COMPARE_MAX} data-testid="compare-add">
          {t('compare.add')}
        </button>
        {picks.length >= COMPARE_MAX && <p data-testid="compare-full">{t('compare.full', { max: COMPARE_MAX })}</p>}
        <p role="status" data-testid="compare-message">
          {message ?? ''}
        </p>
      </fieldset>
      {picks.length < COMPARE_MIN ? (
        <p data-testid="compare-need">{t('compare.needMore', { min: COMPARE_MIN })}</p>
      ) : (
        <CompareView release={release} series={series} picks={picks} colour={colour} name={name} scheme={scheme} view={view} update={update} />
      )}
    </div>
  );
}

interface CompareViewProps {
  release: LoadedRelease;
  series: Series;
  picks: string[];
  colour: (id: string) => string;
  name: (id: string) => string;
  scheme: 'light' | 'dark';
  view: ViewState;
  update: CompareProps['update'];
}

function CompareView({ release, series, picks, colour, name, scheme, view, update }: CompareViewProps) {
  const { t, lang, fixedT } = useLang();
  const chartBox = useRef<HTMLDivElement>(null);
  const { status, observations } = useSeries(series.series_id);
  const grid = useMemo(
    () => (observations ? compareGrid(observations, picks, release.periodById, fixedDimensions(series)) : null),
    [observations, picks, release, series],
  );
  const unitCode = series.unit.code === '%' ? '%' : '';
  const digits = series.display_precision;
  const labels = useMemo(() => grid?.periods.map((p) => p.label[lang]) ?? [], [grid, lang]);
  const unitLabel = series.unit.label[lang];
  // The tooltip writes each cell as the table does, with the unit, flags, and status; a period without a cell reads "No data" (UX-10).
  const tipCell = useMemo(
    () => (o: Observation | undefined) => tooltipCell(o, { lang, unitCode, unitLabel, digits, statusText: (st) => t(`status.${st}`), noData: t('compare.noData') }),
    [t, lang, unitCode, digits, unitLabel],
  );
  const lines = useMemo(
    () =>
      grid
        ? picks.map((g) => ({
            name: name(g),
            colour: colour(g),
            values: grid.periods.map((p) => plotted(grid.cells.get(g)?.get(p.period_id))),
            cells: grid.periods.map((p) => tipCell(grid.cells.get(g)?.get(p.period_id))),
          }))
        : [],
    [grid, picks, name, colour, tipCell],
  );
  const formatValue = useMemo(() => (v: number | null) => (v === null ? t('compare.noNumber') : formatNumber(v, lang, { digits })), [t, lang, digits]);
  const formatAxis = useMemo(() => (v: number) => formatNumber(v, lang), [lang]);

  if (status === 'error') return <StateMessage kind="error" role="alert">{t('compare.error')}</StateMessage>;
  if (!grid) return <p role="status">{t('data.loading')}</p>;
  const missing = withoutValues(grid);
  const shown = observations?.filter((o) => picks.includes(o.geo_id)) ?? [];
  const observedSourceIds = new Set(shown.map((o) => o.source_release_id));
  const climateOnly = (series.themes ?? []).some((theme) => theme.id.startsWith('climate.')) && !(series.themes ?? []).some((theme) => theme.id.startsWith('agriculture.'));
  const downloadCompareCsv = () =>
    downloadText(exportFileName(release, series, 'compare', 'csv'), csvFor(shown, series, release, lang), 'text/csv;charset=utf-8');
  const downloadCompareMetadata = () => {
    const disclaimer = Object.fromEntries(LANGS.map((l) => [l, fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })])) as { en: string; fr: string };
    const meta = buildViewMetadataJson({
      viewType: 'compare_trends',
      release: { manifest: release.manifest, manifestSha256: release.pointer.manifest_sha256 },
      shareHash: pinnedShareHash(view, release.pointer.release_id),
      series: [series],
      sources: resolveSeriesSources(release, [series], observedSourceIds),
      filters: { geographies: picks, series_id: series.series_id },
      transformations: ['aligned_multi_area_trends'],
      disclaimer,
      exportedAt: new Date().toISOString(),
    });
    downloadText(exportFileName(release, series, 'compare_metadata', 'json'), `${JSON.stringify(meta, null, 2)}\n`, 'application/json');
  };
  return (
    <>
      <section aria-labelledby="compare-heading">
        <h2 id="compare-heading">{t('compare.heading', { series: series.label[lang], unit: series.unit.label[lang] })}</h2>
        {climateOnly && series.status === 'experimental' && (
          <p className="indicator__note" data-testid="climate-experimental">
            {t('climate.experimental')}
          </p>
        )}
        <ClimateMethod series={series} />
        {series.emissions_scope && <p className="indicator__note">{t('climate.overlappingScopes')}</p>}
        {grid.periods.length > 0 && (
          <>
            <div ref={chartBox}>
              <CompareChart labels={labels} lines={lines} formatValue={formatValue} formatAxis={formatAxis} noData={t('compare.noData')} scheme={scheme} loading={t('data.loading')} />
            </div>
            <ImageExportButtons
              kind="chart"
              testIdPrefix="export-compare-chart"
              onExport={async (format) => {
                const { exportChartImage } = await import('@/ui/exportImage');
                const firstP = grid.periods[0]?.label[lang] ?? '';
                const lastP = grid.periods.at(-1)?.label[lang] ?? '';
                const periodSpan = firstP && lastP && firstP !== lastP ? `${firstP}–${lastP}` : firstP;
                const captionLines = buildSeriesCaptionLines({
                  kind: 'chart',
                  release,
                  seriesList: [series],
                  periods: periodSpan,
                  observedSourceIds,
                  lang,
                  t,
                });
                await exportChartImage({
                  container: chartBox.current,
                  format,
                  fileName: imageFileName(release.pointer.release_id, release.manifest.synthetic, `${series.series_id}_compare`, format),
                  title: t('compare.heading', { series: series.label[lang], unit: series.unit.label[lang] }),
                  subtitle: picks.map(name).join(' · '),
                  scheme,
                  legend: {
                    swatches: lines.map((l) => {
                      const darkIdx = COMPARE_COLOURS.dark.indexOf(l.colour as (typeof COMPARE_COLOURS.dark)[number]);
                      return {
                        label: l.name,
                        colour: darkIdx >= 0 ? (COMPARE_COLOURS.light[darkIdx] as string) : l.colour,
                      };
                    }),
                  },
                  captionLines,
                });
              }}
            />
          </>
        )}
        <p className="indicator__note">{t('compare.gapsNote')}</p>
        {missing.length > 0 && (
          <p className="indicator__note" data-testid="compare-missing">
            {t('compare.withoutValues', { names: missing.map(name).join(', ') })}
          </p>
        )}
      </section>
      <section aria-labelledby="compare-table-heading">
        <h2 id="compare-table-heading">{t('indicator.tableHeading')}</h2>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="compare-caption">
          <table data-testid="compare-table">
            <caption id="compare-caption">{t('compare.tableCaption', { series: series.label[lang], unit: series.unit.label[lang] })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('indicator.columns.period')}</th>
                {picks.map((g) => (
                  <th key={g} scope="col">
                    {name(g)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.periods.map((p) => (
                <tr key={p.period_id}>
                  <th scope="row">{p.label[lang]}</th>
                  {picks.map((g) => {
                    const o = grid.cells.get(g)?.get(p.period_id);
                    return (
                      <td key={g} className="indicator__num">
                        {o ? formatObservationValue(o, lang, unitCode, { digits }) : t('compare.notReported')}
                        {o && o.status !== 'observed' && (
                          <>
                            {' '}
                            <span className="indicator__status">({t(`status.${o.status}`)})</span>
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="indicator__buttons">
          <button type="button" data-testid="download-compare" onClick={downloadCompareCsv}>
            {t('compare.download')}
          </button>
          <button type="button" data-testid="download-compare-metadata" onClick={downloadCompareMetadata}>
            {t('reproduce.downloadMetadataJson')}
          </button>
        </div>
      </section>
      <ReproducePanel
        release={release}
        view={view}
        update={update}
        seriesList={[series]}
        observedSourceIds={observedSourceIds}
        downloads={[
          { id: 'compare-csv', label: t('compare.download'), onClick: downloadCompareCsv },
          { id: 'compare-metadata-json', label: t('reproduce.downloadMetadataJson'), onClick: downloadCompareMetadata },
        ]}
      />
    </>
  );
}
