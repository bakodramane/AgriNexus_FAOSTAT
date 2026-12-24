import { useId, useMemo } from 'react';
import { africaIncludes, numericOrNull, type Observation, type Series } from '@/core';
import { type LoadedRelease, useSeries } from '@/data';
import { useColourScheme } from '@/geo';
import { compareNames, formatCompact, formatObservationValue, useLang } from '@/i18n';
import { ClimateMethod, isAreaType, periodText, TrendChart, StateMessage } from '@/ui';
import type { CompareProps } from './CompareModule';
import { temperatureYieldRows } from './model';

interface ClimateTrendsProps extends CompareProps {
  release: LoadedRelease;
  yieldSeries: Series;
  temperature: Series;
  africa?: boolean;
}

export function ClimateTrends({ release, view, update, yieldSeries, temperature, africa }: ClimateTrendsProps) {
  const { t, lang } = useLang();
  const tableId = useId();
  const areas = useMemo(() => {
    const compare = compareNames(lang);
    return release.geographies.filter((g) => isAreaType(g) && (!africa || africaIncludes(g)))
      .sort((a, b) => compare(a.label[lang], b.label[lang]));
  }, [release, lang, africa]);
  const area = areas.find((g) => g.geo_id === view.geography);
  const yieldData = useSeries(area ? yieldSeries.series_id : null);
  const temperatureData = useSeries(area ? temperature.series_id : null);
  const rows = useMemo(() => area && yieldData.observations && temperatureData.observations
    ? temperatureYieldRows(yieldData.observations, temperatureData.observations, area.geo_id, release.periodById)
    : [], [area, yieldData.observations, temperatureData.observations, release]);
  const loading = yieldData.status === 'loading' || temperatureData.status === 'loading';
  const failed = yieldData.status === 'error' || temperatureData.status === 'error';
  const caption = area ? `${t('climate.presets.trends')} · ${area.label[lang]}` : '';

  return (
    <section aria-label={t('climate.presets.trends')} data-testid="climate-yield-trends">
      <div className="indicator__controls">
        <label>
          {t('climate.presets.area')}
          <select value={area?.geo_id ?? ''} onChange={(e) => update({ geography: e.target.value || null })}>
            <option value="">{t('climate.presets.chooseArea')}</option>
            {areas.map((g) => <option key={g.geo_id} value={g.geo_id}>{g.label[lang]}</option>)}
          </select>
        </label>
      </div>
      {area && <p>{t('climate.presets.alignment')} {t('climate.presets.nonCausal')}</p>}
      {loading && <p role="status">{t('data.loading')}</p>}
      {failed && <StateMessage kind="error" role="alert">{t('compare.error')}</StateMessage>}
      {area && !loading && !failed && rows.length === 0 && <p>{t('climate.presets.noAreaPairs')}</p>}
      {rows.length > 0 && (
        <>
          <div className="split-maps__panes">
            <SeriesTrend series={yieldSeries} observations={rows.map((r) => ({ year: r.year, observation: r.yieldObservation }))} />
            <SeriesTrend series={temperature} observations={rows.map((r) => ({ year: r.year, observation: r.temperatureObservation }))} />
          </div>
          <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={tableId}>
            <table data-testid="climate-yield-table">
              <caption id={tableId}>{caption}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('climate.presets.year')}</th>
                  {[yieldSeries, temperature].map((s) => (
                    <th key={s.series_id} scope="col">{s.label[lang]} ({s.unit.label[lang]})</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((row) => (
                  <tr key={row.year} data-year={row.year}>
                    <th scope="row">{row.year}</th>
                    <SeriesCell observation={row.yieldObservation} period={periodText(row.yieldPeriod, lang, t)} series={yieldSeries} />
                    <SeriesCell observation={row.temperatureObservation} period={periodText(row.temperaturePeriod, lang, t)} series={temperature} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function SeriesCell({ observation, series, period }: { observation: Observation | undefined; series: Series; period: string }) {
  const { t, lang } = useLang();
  return (
    <td>
      {formatObservationValue(observation, lang, series.unit.code, { digits: series.display_precision })}
      <br />{period}
      {observation && <><br /><small>{[t(`status.${observation.status}`), ...observation.flags, observation.source_release_id].join(' · ')}</small></>}
    </td>
  );
}

function SeriesTrend({ series, observations }: { series: Series; observations: { year: string; observation: Observation | undefined }[] }) {
  const { t, lang } = useLang();
  const scheme = useColourScheme();
  const byYear = new Map(observations.map((row) => [row.year, row.observation]));
  const points = observations.flatMap(({ year, observation }, index) => {
    const previous = observations[index - 1];
    const current = { label: year, value: numericOrNull(observation) };
    // Break the line across a year that has no pair, as well as a reported missing observation.
    return previous && Number(year) > Number(previous.year) + 1
      ? [{ label: '…', value: null }, current]
      : [current];
  });
  return (
    <div className="split-maps__pane">
      <h3>{series.label[lang]} ({series.unit.label[lang]})</h3>
      <ClimateMethod series={series} />
      {points.some((p) => p.value !== null) && (
        <TrendChart points={points} scheme={scheme} loading={t('data.loading')}
          formatAxis={(value) => formatCompact(value, lang)}
          formatValue={(point) => formatObservationValue(byYear.get(point.label), lang, series.unit.code, { digits: series.display_precision })} />
      )}
    </div>
  );
}
