// Cross-sectional scatter view in Compare (M5-03; R-CMP-01 to R-CMP-03, R-STAT-03, R-EXP-02, P-CL-06).
// Pairs two series across countries for one matched period, applying climate comparability checks, strict
// native-period matching (with the sole documented D-117 opt-in for crop yield year N against Dec–Nov
// temperature ending in N), full exclusion reporting, Pearson and Spearman correlation gated at n >= 10,
// accessible matched and excluded tables, and provenance CSV. Never fits or draws a trend line.
import { type ChangeEvent, memo, useDeferredValue, useId, useMemo, useRef } from 'react';
import {
  buildScatterForPeriod,
  buildViewMetadataJson,
  compareSeries,
  type ExclusionReason,
  imageFileName,
  MIN_PAIRS_FOR_CORRELATION,
  type Observation,
  pinnedShareHash,
  prepareScatter,
  safeFileName,
  scatterCsv,
  type ScatterResult,
  type ScatterState,
  type Series,
} from '@/core';
import { type LoadedRelease, useSeries } from '@/data';
import { useColourScheme } from '@/geo';
import { compareNames, DEVELOPER_NAME, formatCompact, formatNumber, formatObservationValue, LANGS, useLang } from '@/i18n';
import { buildSeriesCaptionLines, ClimateMethod, downloadText, ImageExportButtons, periodText, ReproducePanel, resolveSeriesSources, ScatterChart, type ScatterPlotPoint, themeGroups, StateMessage } from '@/ui';
import type { CompareProps } from './CompareModule';
import { compareGroups } from './model';

interface ScatterViewProps extends CompareProps {
  release: LoadedRelease;
  scatter: ScatterState;
}

const unitArg = (series: Series): string => (series.unit.code === '%' ? '%' : '');

function axisTitle(series: Series, lang: 'en' | 'fr', expSuffix: string): string {
  const base = `${series.label[lang]} (${series.unit.label[lang]})`;
  return series.status === 'experimental' ? `${base} ${expSuffix}` : base;
}

function formatWithUnit(obs: Observation | null, series: Series, lang: 'en' | 'fr', fallback: string): string {
  if (!obs) return fallback;
  const formatted = formatObservationValue(obs, lang, unitArg(series), { digits: series.display_precision });
  return series.unit.code === '%' || obs.status === 'missing' || obs.status === 'suppressed' || obs.status === 'not_applicable'
    ? formatted
    : `${formatted} ${series.unit.label[lang]}`;
}

const SeriesOptions = memo(function SeriesOptions({
  groups,
  lang,
  expSuffix,
  moduleLabel,
  byName,
}: {
  groups: ReturnType<typeof compareGroups>;
  lang: 'en' | 'fr';
  expSuffix: string;
  moduleLabel: (module: 'agriculture' | 'food_security' | 'trade' | 'climate') => string;
  byName: (a: string, b: string) => number;
}) {
  return (
    <>
      {groups.map((g) =>
        themeGroups(g.series, g.module, lang, byName).map((theme) => (
          <optgroup key={`${g.module}:${theme.theme.id}`} label={`${moduleLabel(g.module)}: ${theme.theme.label[lang]}`}>
            {theme.items.flatMap((item) =>
              item.series.map((s) => {
                const label = s.label[lang];
                return (
                  <option key={s.series_id} value={s.series_id}>
                    {s.status === 'experimental' && !label.endsWith(expSuffix) ? `${label} ${expSuffix}` : label}
                  </option>
                );
              }),
            )}
          </optgroup>
        )),
      )}
    </>
  );
});

type ReadyScatter = Extract<ScatterResult, { kind: 'ready' }>;

const ScatterTables = memo(function ScatterTables({
  result,
  xSeries,
  ySeries,
  xAxisLabel,
  yAxisLabel,
  periodLabel,
  geoOrder,
  lang,
}: {
  result: ReadyScatter;
  xSeries: Series;
  ySeries: Series;
  xAxisLabel: string;
  yAxisLabel: string;
  periodLabel: string;
  geoOrder: ReadonlyMap<string, number>;
  lang: 'en' | 'fr';
}) {
  const { t } = useLang();
  const matchedCaptionId = useId();
  const excludedCaptionId = useId();
  const notReported = t('compare.notReported');

  const sortedPoints = useMemo(
    () =>
      [...result.points].sort(
        (a, b) => (geoOrder.get(a.geography.geo_id) ?? 0) - (geoOrder.get(b.geography.geo_id) ?? 0),
      ),
    [result.points, geoOrder],
  );
  const sortedExcluded = useMemo(
    () =>
      [...result.excluded].sort(
        (a, b) => (geoOrder.get(a.geo_id) ?? 0) - (geoOrder.get(b.geo_id) ?? 0),
      ),
    [result.excluded, geoOrder],
  );

  return (
    <>
      <section aria-labelledby="scatter-table-heading">
        <h3 id="scatter-table-heading">{t('compare.scatter.matchedTableHeading', { n: result.points.length })}</h3>
        {sortedPoints.length > 0 ? (
          <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={matchedCaptionId}>
            <table data-testid="scatter-table">
              <caption id={matchedCaptionId}>
                {t('compare.scatter.matchedTableCaption', {
                  x: xAxisLabel,
                  y: yAxisLabel,
                  period: periodLabel,
                })}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t('indicator.columns.area')}</th>
                  <th scope="col">{xAxisLabel}</th>
                  <th scope="col">{yAxisLabel}</th>
                  <th scope="col">{t('indicator.columns.period')}</th>
                </tr>
              </thead>
              <tbody>
                {sortedPoints.map((pt) => (
                  <tr key={pt.geography.geo_id} data-geo={pt.geography.geo_id}>
                    <th scope="row">{pt.geography.label[lang]}</th>
                    <td className="num">
                      {formatWithUnit(pt.x, xSeries, lang, notReported)}
                      <br />
                      <small>{[t(`status.${pt.x.status}`), ...pt.x.flags].join(' · ')}</small>
                    </td>
                    <td className="num">
                      {formatWithUnit(pt.y, ySeries, lang, notReported)}
                      <br />
                      <small>{[t(`status.${pt.y.status}`), ...pt.y.flags].join(' · ')}</small>
                    </td>
                    <td>{periodLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{t('compare.scatter.noPoints')}</p>
        )}
      </section>

      <section aria-labelledby="scatter-excluded-heading">
        <h3 id="scatter-excluded-heading">{t('compare.scatter.excludedTableHeading', { n: sortedExcluded.length })}</h3>
        {sortedExcluded.length > 0 ? (
          <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={excludedCaptionId}>
            <table data-testid="scatter-excluded-table">
              <caption id={excludedCaptionId}>{t('compare.scatter.excludedTableCaption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('indicator.columns.area')}</th>
                  <th scope="col">{t('compare.scatter.columnReason')}</th>
                  <th scope="col">{xAxisLabel}</th>
                  <th scope="col">{yAxisLabel}</th>
                </tr>
              </thead>
              <tbody>
                {sortedExcluded.map((ex) => (
                  <tr key={ex.geo_id} data-geo={ex.geo_id} data-reason={ex.reason}>
                    <th scope="row">{ex.geography?.label[lang] ?? ex.geo_id}</th>
                    <td>{t(`compare.scatter.exclusion.${ex.reason}`)}</td>
                    <td className="num">{formatWithUnit(ex.x, xSeries, lang, notReported)}</td>
                    <td className="num">{formatWithUnit(ex.y, ySeries, lang, notReported)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p data-testid="scatter-no-excluded">{t('compare.scatter.noExcluded')}</p>
        )}
      </section>
    </>
  );
});

export function ScatterView({ release, view, update, scatter }: ScatterViewProps) {
  const { t, lang, fixedT } = useLang();
  const chartBox = useRef<HTMLDivElement>(null);
  const scheme = useColourScheme();
  const byName = useMemo(() => compareNames(lang), [lang]);
  const geoOrder = useMemo(() => {
    const sorted = [...release.geographies].sort((a, b) => byName(a.label[lang], b.label[lang]));
    return new Map(sorted.map((g, idx) => [g.geo_id, idx]));
  }, [release, lang, byName]);

  const groups = useMemo(() => compareGroups(release.series), [release]);
  const options = useMemo(() => groups.flatMap((g) => g.series), [groups]);
  const xSeries = release.seriesById.get(scatter.x) ?? options[0];
  const ySeries = release.seriesById.get(scatter.y) ?? options[1] ?? options[0];

  // Check climate comparability before loading shards so blocked pairs draw nothing and fetch nothing.
  const comparability = useMemo(
    () => (xSeries && ySeries ? compareSeries(xSeries, ySeries) : null),
    [xSeries, ySeries],
  );
  const blocked = comparability?.kind === 'blocked' ? comparability.reason : null;

  const xData = useSeries(!blocked && xSeries ? xSeries.series_id : null);
  const yData = useSeries(!blocked && ySeries ? ySeries.series_id : null);

  const prepared = useMemo(() => {
    if (!xSeries || !ySeries || blocked || !xData.observations || !yData.observations) return null;
    return prepareScatter({
      xSeries,
      ySeries,
      xObservations: xData.observations,
      yObservations: yData.observations,
      geographies: release.geoById,
      periods: release.periodById,
      alignment: scatter.alignment,
    });
  }, [xSeries, ySeries, blocked, xData.observations, yData.observations, release, scatter.alignment]);

  const result = useMemo(() => {
    if (!xSeries || !ySeries) return null;
    if (blocked) return { kind: 'blocked' as const, reason: blocked };
    if (!prepared) return null;
    return buildScatterForPeriod(prepared, view.period);
  }, [xSeries, ySeries, blocked, prepared, view.period]);

  const deferredResult = useDeferredValue(result);

  const loading = !blocked && (xData.status === 'loading' || yData.status === 'loading');
  const failed = !blocked && (xData.status === 'error' || yData.status === 'error');

  const expSuffix = t('climate.experimentalSuffix');
  const formatXAxis = useMemo(() => (v: number) => formatCompact(v, lang), [lang]);
  const formatYAxis = useMemo(() => (v: number) => formatCompact(v, lang), [lang]);
  const moduleLabel = useMemo(
    () => (module: 'agriculture' | 'food_security' | 'trade' | 'climate') =>
      t(`modules.${module === 'food_security' ? 'food-security' : module}`),
    [t],
  );

  if (!xSeries || !ySeries) {
    return <p data-testid="scatter-unavailable">{t('compare.noSeries')}</p>;
  }

  const xAxisLabel = axisTitle(xSeries, lang, expSuffix);
  const yAxisLabel = axisTitle(ySeries, lang, expSuffix);
  const eitherExperimental = xSeries.status === 'experimental' || ySeries.status === 'experimental';

  const onChangeX = (e: ChangeEvent<HTMLSelectElement>) => {
    update({ scatter: { x: e.target.value, y: ySeries.series_id, alignment: 'strict' }, period: null });
  };
  const onChangeY = (e: ChangeEvent<HTMLSelectElement>) => {
    update({ scatter: { x: xSeries.series_id, y: e.target.value, alignment: 'strict' }, period: null });
  };

  const caveats = [
    t('compare.scatter.caveats.ecological'),
    t('compare.scatter.caveats.selection'),
    t('compare.scatter.caveats.nonCausal'),
  ];

  const periodPairLabel = (xP: typeof release.periods[number], yP: typeof release.periods[number]) => {
    const xt = periodText(xP, lang, t);
    const yt = periodText(yP, lang, t);
    return xP.period_id === yP.period_id ? xt : t('compare.scatter.alignedPeriodLabel', { xPeriod: xt, yPeriod: yt });
  };

  const readyPoints: ScatterPlotPoint[] =
    result?.kind === 'ready'
      ? result.points.map((pt) => {
          const xFlags = [t(`status.${pt.x.status}`), ...pt.x.flags].join(' ');
          const yFlags = [t(`status.${pt.y.status}`), ...pt.y.flags].join(' ');
          return {
            geoId: pt.geography.geo_id,
            name: pt.geography.label[lang],
            x: pt.xValue,
            y: pt.yValue,
            xFormatted: formatWithUnit(pt.x, xSeries, lang, t('compare.notReported')),
            yFormatted: formatWithUnit(pt.y, ySeries, lang, t('compare.notReported')),
            periodText: `${t('indicator.columns.period')}: ${periodPairLabel(result.period.xPeriod, result.period.yPeriod)}`,
            flagsText: t('compare.scatter.tooltipFlags', { x: xFlags, y: yFlags }),
          };
        })
      : [];

  const exclusionCounts =
    result?.kind === 'ready'
      ? [...result.excluded.reduce((acc, ex) => acc.set(ex.reason, (acc.get(ex.reason) ?? 0) + 1), new Map<ExclusionReason, number>())]
      : [];

  const downloadScatter = () => {
    if (result?.kind !== 'ready') return;
    const csv = scatterCsv({
      releaseId: release.pointer.release_id,
      xSeries,
      ySeries,
      result,
      periods: release.periodById,
      lang,
      caveats,
    });
    const file = `${safeFileName(`${release.pointer.release_id}_${xSeries.series_id}_vs_${ySeries.series_id}_${result.period.id}_scatter`)}.csv`;
    downloadText(file, csv, 'text/csv;charset=utf-8');
  };

  return (
    <div className="indicator" data-testid="compare-scatter">
      <p>{t('compare.scatter.intro')}</p>
      <div className="indicator__controls">
        <label>
          {t('compare.scatter.xLabel')}{' '}
          <select value={xSeries.series_id} onChange={onChangeX} data-testid="scatter-x">
            <SeriesOptions groups={groups} lang={lang} expSuffix={expSuffix} moduleLabel={moduleLabel} byName={byName} />
          </select>
        </label>
        <label>
          {t('compare.scatter.yLabel')}{' '}
          <select value={ySeries.series_id} onChange={onChangeY} data-testid="scatter-y">
            <SeriesOptions groups={groups} lang={lang} expSuffix={expSuffix} moduleLabel={moduleLabel} byName={byName} />
          </select>
        </label>
        {result?.kind === 'ready' && (
          <label>
            {t('compare.scatter.periodLabel')}{' '}
            <select
              value={result.period.id}
              onChange={(e) => update({ period: e.target.value })}
              data-testid="scatter-period"
            >
              {[...result.availablePeriods].reverse().map((pair) => (
                <option key={pair.id} value={pair.id}>
                  {periodPairLabel(pair.xPeriod, pair.yPeriod)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {eitherExperimental && (
        <p className="indicator__note" data-testid="scatter-experimental">
          {t('compare.scatter.experimentalNotice')}
        </p>
      )}
      <ClimateMethod series={xSeries} />
      {ySeries.series_id !== xSeries.series_id && <ClimateMethod series={ySeries} />}

      {loading && <p role="status">{t('data.loading')}</p>}
      {failed && <StateMessage kind="error" role="alert">{t('compare.error')}</StateMessage>}

      {result?.kind === 'blocked' && (
        <p role="alert" className="indicator__note" data-testid="scatter-blocked" data-reason={result.reason}>
          {t(`compare.maps.blocked.${result.reason}`)}
        </p>
      )}

      {result?.kind === 'period_rejected' && (
        <div data-testid="scatter-period-rejected" data-reason={result.reason}>
          <p role="status">{t(`compare.scatter.rejected.${result.reason}`)}</p>
          {result.canOptInYieldTemperature && (
            <div className="indicator__buttons">
              <button
                type="button"
                data-testid="scatter-enable-yt"
                onClick={() => update({ scatter: { x: xSeries.series_id, y: ySeries.series_id, alignment: 'yield_temperature' }, period: null })}
              >
                {t('compare.scatter.optInYieldTemperature')}
              </button>
            </div>
          )}
        </div>
      )}

      {result?.kind === 'ready' && (
        <>
          <section aria-labelledby="scatter-heading">
            <h2 id="scatter-heading">
              {t('compare.scatter.heading', {
                x: xAxisLabel,
                y: yAxisLabel,
                period: periodPairLabel(result.period.xPeriod, result.period.yPeriod),
              })}
            </h2>
            {result.alignment === 'yield_temperature' && (
              <div className="indicator__note" data-testid="scatter-alignment-note">
                <p>{t('compare.scatter.yieldTemperatureActive')}</p>
                <button
                  type="button"
                  data-testid="scatter-disable-yt"
                  onClick={() => update({ scatter: { x: xSeries.series_id, y: ySeries.series_id, alignment: 'strict' }, period: null })}
                >
                  {t('compare.scatter.returnStrict')}
                </button>
              </div>
            )}

            {readyPoints.length > 0 ? (
              <>
                <div ref={chartBox}>
                  <ScatterChart
                    points={readyPoints}
                    xLabel={xAxisLabel}
                    yLabel={yAxisLabel}
                    formatXAxis={formatXAxis}
                    formatYAxis={formatYAxis}
                    scheme={scheme}
                    loading={t('data.loading')}
                  />
                </div>
                <ImageExportButtons
                  kind="chart"
                  testIdPrefix="export-scatter-chart"
                  onExport={async (format) => {
                    const { exportChartImage } = await import('@/ui/exportImage');
                    const pLabel = periodPairLabel(result.period.xPeriod, result.period.yPeriod);
                    const statsNote =
                      result.stats.pearson !== null && result.stats.spearman !== null
                        ? `n = ${result.stats.n}; Pearson r = ${formatNumber(result.stats.pearson, lang, { digits: 3 })}; Spearman ρ = ${formatNumber(result.stats.spearman, lang, { digits: 3 })}`
                        : `n = ${result.stats.n}; ${t('compare.scatter.withheldLabel')}`;
                    const captionLines = buildSeriesCaptionLines({
                      kind: 'chart',
                      release,
                      seriesList: [xSeries, ySeries],
                      title: `${xSeries.label[lang]} × ${ySeries.label[lang]}`,
                      unit: `${xSeries.unit.label[lang]} / ${ySeries.unit.label[lang]}`,
                      periods: pLabel,
                      observedSourceIds: new Set(result.points.flatMap((pt) => [pt.x.source_release_id, pt.y.source_release_id])),
                      extraNotes: [statsNote, ...caveats],
                      lang,
                      t,
                    });
                    const periodSlug =
                      result.period.xPeriod.period_id === result.period.yPeriod.period_id
                        ? result.period.xPeriod.period_id
                        : `${result.period.xPeriod.period_id}_${result.period.yPeriod.period_id}`;
                    await exportChartImage({
                      container: chartBox.current,
                      format,
                      fileName: imageFileName(release.pointer.release_id, release.manifest.synthetic, `${xSeries.series_id}_vs_${ySeries.series_id}_${periodSlug}_scatter`, format),
                      title: `${xSeries.label[lang]} × ${ySeries.label[lang]}`,
                      subtitle: `${pLabel} (${statsNote})`,
                      scheme,
                      captionLines,
                    });
                  }}
                />
              </>
            ) : (
              <p data-testid="scatter-no-points">{t('compare.scatter.noPoints')}</p>
            )}

            <section aria-labelledby="scatter-stats-heading" data-testid="scatter-stats">
              <h3 id="scatter-stats-heading">{t('compare.scatter.statsHeading')}</h3>
              <dl className="value-card__facts">
                <dt>{t('compare.scatter.statMatchedPeriod')}</dt>
                <dd data-testid="scatter-matched-period">{periodPairLabel(result.period.xPeriod, result.period.yPeriod)}</dd>
                <dt>{t('compare.scatter.statMethod')}</dt>
                <dd>{t('compare.scatter.methodText')}</dd>
                <dt>{t('compare.scatter.statPairs')}</dt>
                <dd data-testid="scatter-n">{formatNumber(result.stats.n, lang, { digits: 0 })}</dd>
                <dt>{t('compare.scatter.statExcluded')}</dt>
                <dd data-testid="scatter-excluded-count">
                  {formatNumber(result.excluded.length, lang, { digits: 0 })}
                  {exclusionCounts.length > 0 && (
                    <> ({exclusionCounts.map(([reason, count]) => `${t(`compare.scatter.exclusion.${reason}`)}: ${formatNumber(count, lang, { digits: 0 })}`).join('; ')})</>
                  )}
                </dd>
                <dt>{t('compare.scatter.statPearson')}</dt>
                <dd data-testid="scatter-pearson">
                  {result.stats.pearson !== null
                    ? formatNumber(result.stats.pearson, lang, { digits: 3 })
                    : t('compare.scatter.withheldLabel')}
                </dd>
                <dt>{t('compare.scatter.statSpearman')}</dt>
                <dd data-testid="scatter-spearman">
                  {result.stats.spearman !== null
                    ? formatNumber(result.stats.spearman, lang, { digits: 3 })
                    : t('compare.scatter.withheldLabel')}
                </dd>
              </dl>
              {result.stats.withheldReason && (
                <StateMessage kind="withheld" role="status" data-testid="scatter-withheld" data-reason={result.stats.withheldReason}>
                  {t(`compare.scatter.withheld.${result.stats.withheldReason}`, { min: MIN_PAIRS_FOR_CORRELATION, n: result.stats.n })}
                </StateMessage>
              )}
              <ul className="indicator__note" data-testid="scatter-caveats">
                {caveats.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </section>

            <div className="indicator__buttons">
              <button type="button" data-testid="download-scatter" onClick={downloadScatter}>
                {t('compare.scatter.download')}
              </button>
              <button
                type="button"
                data-testid="download-scatter-metadata"
                onClick={() => {
                  const disclaimer = Object.fromEntries(LANGS.map((l) => [l, fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })])) as { en: string; fr: string };
                  const observedIds = new Set(result.points.flatMap((pt) => [pt.x.source_release_id, pt.y.source_release_id]));
                  const periodSlug =
                    result.period.xPeriod.period_id === result.period.yPeriod.period_id
                      ? result.period.xPeriod.period_id
                      : `${result.period.xPeriod.period_id}_${result.period.yPeriod.period_id}`;
                  const meta = buildViewMetadataJson({
                    viewType: 'compare_scatter',
                    release: { manifest: release.manifest, manifestSha256: release.pointer.manifest_sha256 },
                    shareHash: pinnedShareHash(view, release.pointer.release_id),
                    series: [xSeries, ySeries],
                    sources: resolveSeriesSources(release, [xSeries, ySeries], observedIds),
                    filters: {
                      x: xSeries.series_id,
                      y: ySeries.series_id,
                      alignment: scatter.alignment,
                      x_period: result.period.xPeriod.period_id,
                      y_period: result.period.yPeriod.period_id,
                      n_matched: result.stats.n,
                      n_excluded: result.excluded.length,
                    },
                    transformations: [
                      'country_only_pairing',
                      scatter.alignment === 'yield_temperature' ? 'd117_yield_temperature_opt_in' : 'strict_native_period_alignment',
                      'pearson_and_spearman_gated_n_ge_10',
                    ],
                    disclaimer,
                    exportedAt: new Date().toISOString(),
                    notes: { caveats: caveats.join(' ') },
                  });
                  const suffix = release.manifest.synthetic ? '_SYNTHETIC' : '';
                  downloadText(`${safeFileName(`agrinexus_${release.pointer.release_id}_scatter_${periodSlug}_metadata${suffix}`)}.json`, `${JSON.stringify(meta, null, 2)}\n`, 'application/json');
                }}
              >
                {t('reproduce.downloadMetadataJson')}
              </button>
            </div>
          </section>

          {deferredResult?.kind === 'ready' && (
            <ScatterTables
              result={deferredResult}
              xSeries={xSeries}
              ySeries={ySeries}
              xAxisLabel={xAxisLabel}
              yAxisLabel={yAxisLabel}
              periodLabel={periodPairLabel(deferredResult.period.xPeriod, deferredResult.period.yPeriod)}
              geoOrder={geoOrder}
              lang={lang}
            />
          )}
        </>
      )}
      <ReproducePanel
        release={release}
        view={view}
        update={update}
        seriesList={[xSeries, ySeries]}
        observedSourceIds={
          result?.kind === 'ready'
            ? new Set(result.points.flatMap((pt) => [pt.x.source_release_id, pt.y.source_release_id]))
            : undefined
        }
        downloads={
          result?.kind === 'ready'
            ? [
                { id: 'scatter-csv', label: t('compare.scatter.download'), onClick: downloadScatter },
                {
                  id: 'scatter-metadata-json',
                  label: t('reproduce.downloadMetadataJson'),
                  onClick: () => {
                    const disclaimer = Object.fromEntries(LANGS.map((l) => [l, fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })])) as { en: string; fr: string };
                    const observedIds = new Set(result.points.flatMap((pt) => [pt.x.source_release_id, pt.y.source_release_id]));
                    const periodSlug =
                      result.period.xPeriod.period_id === result.period.yPeriod.period_id
                        ? result.period.xPeriod.period_id
                        : `${result.period.xPeriod.period_id}_${result.period.yPeriod.period_id}`;
                    const meta = buildViewMetadataJson({
                      viewType: 'compare_scatter',
                      release: { manifest: release.manifest, manifestSha256: release.pointer.manifest_sha256 },
                      shareHash: pinnedShareHash(view, release.pointer.release_id),
                      series: [xSeries, ySeries],
                      sources: resolveSeriesSources(release, [xSeries, ySeries], observedIds),
                      filters: { x: xSeries.series_id, y: ySeries.series_id, alignment: scatter.alignment, x_period: result.period.xPeriod.period_id, y_period: result.period.yPeriod.period_id },
                      transformations: ['country_only_pairing', 'pearson_and_spearman_gated_n_ge_10'],
                      disclaimer,
                      exportedAt: new Date().toISOString(),
                    });
                    const suffix = release.manifest.synthetic ? '_SYNTHETIC' : '';
                    downloadText(`${safeFileName(`agrinexus_${release.pointer.release_id}_scatter_${periodSlug}_metadata${suffix}`)}.json`, `${JSON.stringify(meta, null, 2)}\n`, 'application/json');
                  },
                },
              ]
            : []
        }
      />
    </div>
  );
}
