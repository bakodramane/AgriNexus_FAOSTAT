// The SDG 2 tracker section of the Food Security module (P-FS-07; R-CMP-04, R-STAT-01): for each of the
// five indicators, its target text for context, and a table of the World and the selected area with the
// value in the exact baseline period, the latest value, and the change in percentage points. A missing
// baseline is refused with the reason (see sdg.ts); no row says whether a target is met or on track.
import type { Observation, Series, ViewState } from '@/core';
import { type LoadedRelease, useSeries } from '@/data';
import { formatNumber, formatObservationValue, formatPercentagePoints, useLang } from '@/i18n';
import { SDG_ITEMS, type SdgItem, type SdgRow, sdgRow, sdgRule, sdgSeries, worldGeoId } from './sdg';
import { StateMessage } from '@/ui';

export interface SdgTrackerProps {
  release: LoadedRelease;
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export function SdgTracker({ release, view, update }: SdgTrackerProps) {
  const { t } = useLang();
  const world = worldGeoId((id) => release.geoById.has(id));
  const geoIds = [world, view.geography].filter((g, i, all): g is string => g !== null && all.indexOf(g) === i);
  return (
    <section aria-labelledby="sdg-heading" className="indicator__sdg" data-testid="sdg-tracker">
      <h2 id="sdg-heading">{t('foodSecurity.sdg.heading')}</h2>
      <p>{t('foodSecurity.sdg.intro')}</p>
      <p data-testid="sdg-no-claims">{t('foodSecurity.sdg.noClaims')}</p>
      {SDG_ITEMS.map((item) => {
        const series = sdgSeries(item, release.seriesById);
        return series ? (
          <SdgCard key={item.key} item={item} series={series} release={release} geoIds={geoIds} update={update} />
        ) : (
          <article key={item.key} className="indicator__sdg-item" data-testid={`sdg-${item.key}`}>
            <h3>
              {t(`foodSecurity.sdg.items.${item.key}.code`)}: {t(`foodSecurity.sdg.items.${item.key}.name`)}
            </h3>
            <p data-testid="sdg-status">{t('foodSecurity.sdg.notInRelease')}</p>
          </article>
        );
      })}
    </section>
  );
}

interface SdgCardProps {
  item: SdgItem;
  series: Series;
  release: LoadedRelease;
  geoIds: string[];
  update: SdgTrackerProps['update'];
}

function SdgCard({ item, series, release, geoIds, update }: SdgCardProps) {
  const { t, lang } = useLang();
  const { status, observations } = useSeries(series.series_id);
  const rule = sdgRule(series);
  const headingId = `sdg-${item.key}-heading`;
  const baselineLabel = release.periodById.get(item.baseline)?.label[lang] ?? item.baseline;
  const digits = series.display_precision;
  const unit = series.unit.code === '%' ? '%' : '';
  const value = (o: Observation | null) => (o ? formatObservationValue(o, lang, unit, { digits }) : t('foodSecurity.sdg.none'));
  const periodOf = (o: Observation | null) => (o ? (release.periodById.get(o.period_id)?.label[lang] ?? o.period_id) : '');
  const changeText = (r: SdgRow) =>
    r.change === null
      ? ''
      : rule === 'percentage_point'
        ? formatPercentagePoints(r.change, lang)
        : rule === 'percent'
          ? `${formatNumber(r.change, lang, { digits: 1, signed: true })}\u00a0%`
          : `${formatNumber(r.change, lang, { digits, signed: true })}\u00a0${series.unit.label[lang]}`;
  const rows = observations ? geoIds.map((g) => sdgRow(observations, g, item.baseline, release.periodById, rule)) : [];
  return (
    <article aria-labelledby={headingId} className="indicator__sdg-item" data-testid={`sdg-${item.key}`}>
      <h3 id={headingId}>
        {t(`foodSecurity.sdg.items.${item.key}.code`)}: {series.label[lang]}
      </h3>
      <p>
        <strong>{t('foodSecurity.sdg.targetLabel')}</strong> {t(`foodSecurity.sdg.items.${item.key}.target`)}
      </p>
      <p>{t('foodSecurity.sdg.baseline', { period: baselineLabel })}</p>
      {status === 'error' ? (
        <StateMessage kind="error" role="alert">{t('foodSecurity.sdg.error')}</StateMessage>
      ) : status !== 'ready' ? (
        <p role="status">{t('foodSecurity.sdg.loading')}</p>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="sdg-caption">
          <table className="indicator__table" data-testid="sdg-table">
            <caption id="sdg-caption">{t('foodSecurity.sdg.tableCaption', { code: item.code, period: baselineLabel })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('indicator.columns.area')}</th>
                <th scope="col">{t('foodSecurity.sdg.columns.baseline')}</th>
                <th scope="col">{t('foodSecurity.sdg.columns.latest')}</th>
                <th scope="col">{t('foodSecurity.sdg.columns.change')}</th>
                <th scope="col">{t('foodSecurity.sdg.columns.note')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.geoId} data-geo={r.geoId}>
                  <th scope="row">{release.geoById.get(r.geoId)?.label[lang] ?? r.geoId}</th>
                  <td className="indicator__num">{value(r.baseline)}</td>
                  <td className="indicator__num">
                    {value(r.latest)}
                    {r.latest ? ` (${periodOf(r.latest)})` : ''}
                  </td>
                  <td className="indicator__num" data-testid="sdg-change">
                    {changeText(r)}
                  </td>
                  <td data-testid="sdg-reason">{r.reason ? t(`foodSecurity.sdg.reasons.${r.reason}`, { period: baselineLabel }) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button
        type="button"
        data-testid="sdg-open"
        onClick={() => update({ indicator: series.series_id, changeFrom: item.baseline, period: null }, 'push')}
      >
        {t('foodSecurity.sdg.open')}
      </button>
    </article>
  );
}
