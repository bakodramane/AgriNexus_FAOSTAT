// Partner analysis under the flow map (M3-08; R-STAT-02, R-EXP-01; P-TR-03 to P-TR-06, P-TR-09):
// - coverage of the reported total by identified partners, the unallocated figure, and the self-pair and
//   historical amounts beside it, with a note when identified partners exceed the total (P-TR-04);
// - concentration (HHI on the 0 to 1 scale, top-three share of the total), withheld with its reason outside
//   90 to 100 % coverage (P-TR-06);
// - the selected partner's mirror declaration, descriptive only: it never replaces the reporter's (P-TR-05);
// - regional within- and outside-region shares by UN M49 region from the release's regional sums (P-TR-09);
// - the partner CSV, with the source citation and the third-party note on every row (D-15).
// The reported total is the TCL observation of the indicator's own series for the reporter and year.
import { type ReactNode, useMemo, useState } from 'react';
import {
  type Observation,
  partnerBreakdown,
  partnersCsv,
  type PartnerValue,
  regionalShares,
  regionMatrix,
  safeFileName,
  type Series,
  type TradeObservation,
  tradeConcentration,
  mirrorDiscrepancy,
} from '@/core';
import { type LoadedRelease, regionItems, useSeries, useTradeRegions, useTradeRows } from '@/data';
import { formatNumber, formatObservationValue, formatPercent, type Lang, useLang } from '@/i18n';
import { downloadText, StateMessage } from '@/ui';
import { type Direction, type FlowMeasure, mirrorOf, type PartnerRow, shareText } from './partners';

export type TotalResult = { status: 'loading' } | { status: 'error' } | { status: 'ready'; observation: Observation | null };

/** The reporter's reported national total (TCL) for the flow and year: the indicator series' own row. */
export function useReportedTotal(series: Series, reporter: string, year: number): TotalResult {
  const data = useSeries(series.series_id, `${year}-01-01`, `${year}-12-31`);
  return useMemo((): TotalResult => {
    if (data.status === 'error') return { status: 'error' };
    if (data.status !== 'ready') return { status: 'loading' };
    const period = String(year);
    return { status: 'ready', observation: data.observations.find((o) => o.geo_id === reporter && o.period_id === period) ?? null };
  }, [data, reporter, year]);
}

/** Status and flags of a value, as published. */
function StatusNote({ o }: { o: Pick<TradeObservation, 'status' | 'flags'> }) {
  const { t } = useLang();
  return (
    <span className="trade__metric-note">
      {t(`status.${o.status}`)}
      {o.flags.length > 0 && ` (${o.flags.join(', ')})`}
    </span>
  );
}

interface CoverageProps {
  reporter: string;
  reporterName: string;
  year: number;
  values: readonly PartnerValue[];
  total: TotalResult;
  unit: string;
}

/** Coverage, unallocated, and concentration for one flow (P-TR-04, P-TR-06). */
export function CoveragePanel({ reporter, reporterName, year, values, total, unit }: CoverageProps) {
  const { t, lang } = useLang();
  const headingId = 'trade-coverage-heading';
  const n = (v: number | null) => (v === null ? t('trade.coverage.none') : `${formatNumber(v, lang, { digits: 0 })} ${unit}`);
  let body: ReactNode;
  if (total.status === 'loading') body = <p role="status">{t('trade.coverage.loading')}</p>;
  else if (total.status === 'error') body = <StateMessage kind="error" role="status">{t('trade.coverage.error')}</StateMessage>;
  else {
    const o = total.observation;
    const totalValue = o?.numeric_value ?? null;
    const b = partnerBreakdown(reporter, values, totalValue);
    const c = tradeConcentration(reporter, values, totalValue);
    body = (
      <>
        <dl className="trade__metrics">
          <div data-testid="coverage-total">
            <dt>{t('trade.coverage.total')}</dt>
            <dd>
              {o ? formatObservationValue(o, lang, unit, { digits: 0 }) : t('trade.coverage.totalMissing')}
              {o && <StatusNote o={o} />}
            </dd>
          </div>
          <div data-testid="coverage-identified">
            <dt>{t('trade.coverage.identified', { count: b.identifiedPartners })}</dt>
            <dd>{n(b.identified)}</dd>
          </div>
          <div data-testid="coverage-share">
            <dt>{t('trade.coverage.coverage')}</dt>
            <dd>{formatPercent(b.coverage, lang)}</dd>
          </div>
          <div data-testid="coverage-unallocated">
            <dt>{t('trade.coverage.unallocated')}</dt>
            <dd>
              {b.unallocated === null ? t('trade.coverage.none') : `${formatNumber(b.unallocated, lang, { digits: 0 })} ${unit}`}
              <span className="trade__metric-note">{t('trade.coverage.unallocatedNote')}</span>
            </dd>
          </div>
          <div data-testid="coverage-self">
            <dt>{t('trade.coverage.selfPair')}</dt>
            <dd>{n(b.selfPair)}</dd>
          </div>
          <div data-testid="coverage-historical">
            <dt>{t('trade.coverage.historical')}</dt>
            <dd>{n(b.historical)}</dd>
          </div>
          {c.withheld === null && (
            <>
              <div data-testid="concentration-hhi">
                <dt>{t('trade.coverage.hhi')}</dt>
                <dd>
                  {formatNumber(c.hhi, lang, { fixed: 3 })}
                  <span className="trade__metric-note">{t('trade.coverage.hhiNote')}</span>
                </dd>
              </div>
              <div data-testid="concentration-top3">
                <dt>{t('trade.coverage.topThree')}</dt>
                <dd>{formatPercent(c.topThree, lang)}</dd>
              </div>
            </>
          )}
        </dl>
        {b.coverage !== null && b.coverage > 100 && <p data-testid="coverage-above-100">{t('trade.coverage.above100')}</p>}
        {c.withheld !== null && (
          <StateMessage kind="withheld" data-testid="concentration-withheld" data-reason={c.withheld}>
            {t(`trade.coverage.withheld.${c.withheld}`, {
              coverage: formatPercent(c.coverage, lang),
              threshold: formatPercent(c.threshold, lang, { fixed: 0 }),
            })}
          </StateMessage>
        )}
      </>
    );
  }
  return (
    <section aria-labelledby={headingId} data-testid="partners-coverage">
      <h3 id={headingId}>{t('trade.coverage.heading')}</h3>
      <p>{t('trade.coverage.intro', { reporter: reporterName, year })}</p>
      {body}
    </section>
  );
}

interface MirrorProps {
  release: LoadedRelease;
  item: string;
  itemLabel: string;
  reporter: string;
  partner: string | null;
  year: number;
  direction: Direction;
  measure: FlowMeasure;
  /** The reporter's own row for the partner, or null when it reports none. */
  own: TradeObservation | null;
  unit: string;
}

/** The selected partner's own declaration of the same trade (P-TR-05). Descriptive: nothing is replaced. */
export function MirrorPanel({ release, item, itemLabel, reporter, partner, year, direction, measure, own, unit }: MirrorProps) {
  const { t, lang } = useLang();
  const name = (geoId: string) => release.geoById.get(geoId)?.label[lang] ?? geoId;
  const type = partner ? release.geoById.get(partner)?.geo_type : undefined;
  const eligible = partner !== null && partner !== reporter && (type === 'country' || type === 'territory');
  const result = useTradeRows(eligible ? item : null, eligible ? partner : null, year);
  const headingId = 'trade-mirror-heading';
  let body: ReactNode;
  if (!partner) body = <p>{t('trade.mirror.choose')}</p>;
  else if (partner === reporter) body = <p>{t('trade.mirror.self', { reporter: name(reporter) })}</p>;
  else if (!eligible) body = <p>{t('trade.mirror.notCountry')}</p>;
  else if (result.status === 'error') body = <StateMessage kind="error" role="status">{t('trade.mirror.error', { partner: name(partner) })}</StateMessage>;
  else if (result.status !== 'ready') body = <p role="status">{t('trade.mirror.loading', { partner: name(partner) })}</p>;
  else if (result.trade.files.length === 0) body = <p data-testid="mirror-not-reporter">{t('trade.mirror.notReporter', { partner: name(partner) })}</p>;
  else {
    const mirror = mirrorOf(result.trade.rows, reporter, year, direction, measure);
    const imported = direction === 'import' ? own : mirror;
    const exported = direction === 'export' ? own : mirror;
    const importer = direction === 'import' ? reporter : partner;
    const exporter = direction === 'export' ? reporter : partner;
    const diff = mirrorDiscrepancy(exported?.numeric_value ?? null, imported?.numeric_value ?? null);
    const cell = (o: TradeObservation | null) =>
      o ? (
        <>
          {formatObservationValue(o, lang, '', { digits: 0 })} <StatusNote o={o} />
        </>
      ) : (
        t('trade.mirror.noRow')
      );
    body = (
      <>
        <p>{t('trade.mirror.intro', { year, reporter: name(reporter) })}</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="trade-mirror-caption">
          <table data-testid="mirror-table">
            <caption id="trade-mirror-caption">
              {t('trade.mirror.caption', { exporter: name(exporter), importer: name(importer), item: itemLabel, year, unit })}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('trade.mirror.importer', { name: name(importer) })}</th>
                <th scope="col">{t('trade.mirror.exporter', { name: name(exporter) })}</th>
                <th scope="col">{t('trade.mirror.absolute')}</th>
                <th scope="col">{t('trade.mirror.relative')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="num" data-testid="mirror-imports">
                  {cell(imported)}
                </td>
                <td className="num" data-testid="mirror-exports">
                  {cell(exported)}
                </td>
                <td className="num">{formatNumber(diff.absolute, lang, { digits: 0 })}</td>
                <td className="num" data-testid="mirror-relative">
                  {formatPercent(diff.relative, lang, { signed: true })}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        {measure === 'value' && <p className="indicator__note">{t('trade.mirror.valueNote')}</p>}
      </>
    );
  }
  return (
    <section aria-labelledby={headingId} data-testid="partners-mirror">
      <h3 id={headingId}>{t('trade.mirror.heading')}</h3>
      {body}
    </section>
  );
}

interface RegionsProps {
  release: LoadedRelease;
  item: string;
  year: number;
  direction: Direction;
  measure: FlowMeasure;
  flowName: string;
  unit: string;
}

/** Within- and outside-region shares by UN M49 region (P-TR-09); loaded when opened, as in FTN. */
export function RegionsPanel(props: RegionsProps) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  if (!regionItems(props.release).has(props.item)) return null;
  return (
    <details className="trade__regions" data-testid="partners-regions" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t('trade.regions.summary')}</summary>
      {open && <RegionsBody {...props} />}
    </details>
  );
}

function RegionsBody({ item, year, direction, measure, flowName, unit }: RegionsProps) {
  const { t, lang } = useLang();
  const result = useTradeRegions(item);
  if (result.status === 'error') return <StateMessage kind="error" role="status">{t('trade.regions.error')}</StateMessage>;
  if (result.status !== 'ready') return <p role="status">{t('trade.regions.loading')}</p>;
  const doc = result.regions;
  const period = String(year);
  const rows = regionalShares(doc, period, direction, measure);
  const labelOf = new Map(doc.regions.map((r) => [r.code, r.label[lang]]));
  const order = [...doc.regions].sort((a, b) => a.label[lang].localeCompare(b.label[lang], lang));
  if (rows.every((r) => r.mapped === null)) return <p data-testid="regions-empty">{t('trade.regions.noYear', { year })}</p>;
  const byRegion = new Map(rows.map((r) => [r.region, r]));
  const matrix = regionMatrix(doc, period, direction, measure);
  const num = (v: number | null) => formatNumber(v, lang, { digits: 0 });
  const ex = doc.excluded;
  return (
    <>
      <p>{t('trade.regions.intro', { flow: flowName, year })}</p>
      <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="trade-regions-caption">
        <table data-testid="regions-table">
          <caption id="trade-regions-caption">{t('trade.regions.caption', { flow: flowName, year, unit })}</caption>
          <thead>
            <tr>
              <th scope="col">{t('trade.regions.region')}</th>
              <th scope="col">{t('trade.regions.within')}</th>
              <th scope="col">{t('trade.regions.outside')}</th>
              <th scope="col">{t('trade.regions.withinShare')}</th>
              <th scope="col">{t('trade.regions.outsideShare')}</th>
              <th scope="col">{t('trade.regions.coverage')}</th>
              <th scope="col">{t('trade.regions.reporters')}</th>
              <th scope="col">{t('trade.regions.totalReporters')}</th>
            </tr>
          </thead>
          <tbody>
            {order.map(({ code }) => {
              const r = byRegion.get(code);
              return (
                <tr key={code} data-region={code}>
                  <th scope="row">{labelOf.get(code)}</th>
                  <td className="num">{num(r?.within ?? null)}</td>
                  <td className="num">{num(r?.outside ?? null)}</td>
                  <td className="num">{formatPercent(r?.withinShare ?? null, lang)}</td>
                  <td className="num">{formatPercent(r?.outsideShare ?? null, lang)}</td>
                  <td className="num">{formatPercent(r?.coverage ?? null, lang)}</td>
                  <td className="num">{r?.matrixReporters ?? 0}</td>
                  <td className="num">{r?.totalReporters ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="indicator__note">{t('trade.regions.note')}</p>
      <p className="indicator__note" data-testid="regions-excluded">
        {t('trade.regions.excluded', {
          selfPairs: formatNumber(ex.self_pair_rows, lang, { digits: 0 }),
          missing: formatNumber(ex.missing_value_rows, lang, { digits: 0 }),
          historical: formatNumber(ex.historical_partner_rows, lang, { digits: 0 }),
          noRegion: formatNumber(ex.no_region_rows, lang, { digits: 0 }),
        })}
      </p>
      <details>
        <summary>{t('trade.regions.matrix')}</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="trade-matrix-caption">
          <table data-testid="regions-matrix">
            <caption id="trade-matrix-caption">{t('trade.regions.matrixCaption', { flow: flowName, year, unit })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('trade.regions.region')}</th>
                {order.map(({ code }) => (
                  <th scope="col" key={code}>
                    {labelOf.get(code)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {order.map(({ code }) => (
                <tr key={code}>
                  <th scope="row">{labelOf.get(code)}</th>
                  {order.map(({ code: partner }) => (
                    <td className="num" key={partner}>
                      {num(matrix.get(code)?.get(partner) ?? null)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

interface DownloadProps {
  release: LoadedRelease;
  series: Series;
  reporter: string;
  year: number;
  direction: Direction;
  measure: FlowMeasure;
  rows: readonly PartnerRow[];
  total: number | null;
}

export function partnerFileName(release: LoadedRelease, item: string, reporter: string, direction: Direction, measure: FlowMeasure, year: number): string {
  const synthetic = release.manifest.synthetic ? '_SYNTHETIC' : '';
  return `${safeFileName(`agrinexus_${release.manifest.release_id}_trade_${item}_${reporter}_${direction}_${measure}_${year}${synthetic}`)}.csv`;
}

export function partnerCsvText(
  release: LoadedRelease,
  series: Series,
  reporter: string,
  rows: readonly PartnerRow[],
  total: number | null,
  lang: Lang,
  note: string,
): string | null {
  const geo = release.geoById.get(reporter);
  if (!geo) return null;
  const citations = new Map(release.sources.map((s) => [s.source_release_id, s.citation]));
  return partnersCsv(
    rows.map((r) => ({ ...r, partner: release.geoById.get(r.observation.partner_geo_id) ?? null })),
    { reporter: geo, itemLabel: series.item.label[lang], reportedTotal: total, citations, note },
    lang,
  );
}

/** Every partner row of the flow and year as CSV (R-EXP-01, D-15). */
export function PartnerDownload({ release, series, reporter, year, direction, measure, rows, total }: DownloadProps) {
  const { t, lang } = useLang();
  const reporterName = release.geoById.get(reporter)?.label[lang] ?? reporter;
  return (
    <div className="trade__download">
      <button
        type="button"
        data-testid="download-partners"
        onClick={() => {
          const text = partnerCsvText(release, series, reporter, rows, total, lang, t('trade.partners.csvNote'));
          if (text) downloadText(partnerFileName(release, series.item.code, reporter, direction, measure, year), text, 'text/csv;charset=utf-8');
        }}
      >
        {t('trade.partners.download')}
      </button>
      <p className="indicator__note">{t('trade.partners.downloadNote', { reporter: reporterName })}</p>
    </div>
  );
}

export { shareText };
