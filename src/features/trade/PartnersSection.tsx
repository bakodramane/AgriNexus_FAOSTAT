// Bilateral flow map and partner table (M3-07; R-STAT-02, R-STAT-05, R-ARCH-05; P-TR-02, P-TR-15). One
// reporter's perspective per map: its import rows draw lines from each partner to it, its export rows from
// it to each partner, as the reporter declares them (a partner's own report may differ; mirrors are M3-08).
// The largest 5, 10, or 20 identified partners are drawn, with the share of identified trade left out; the
// table gives the same partners with status and flags, and is the alternative to the map. The year is the
// indicator view's (`view.period`), or the latest year with partner rows. Partners are picked with the
// keyboard as areas are on the indicator map, and the pick is kept in the URL (`pt`).
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import {
  barShares,
  type BoundaryFeature,
  hasNumber,
  type ExportLegendSwatch,
  imageFileName,
  lowBandwidthOn,
  type Series,
  topPartners,
  type TradeObservation,
  TRADE_SCOPE_ITEMS,
  type ViewState,
} from '@/core';
import { type LoadedRelease, tradeItems, useGeometry, useTradeRows } from '@/data';
import { areaAnchors, type FlowOverlay, flowLines, GeoMap, type LonLat, type MapFill, PALETTES, useColourScheme } from '@/geo';
import { formatNumber, formatObservationValue, useLang } from '@/i18n';
import { buildSeriesCaptionLines, Button, ImageExportButtons, saveDataRequested, TableBar, TradeMatrixReason, TableEmpty, TableTools, useTableWindow, StateMessage } from '@/ui';
import { CoveragePanel, MirrorPanel, PartnerDownload, RegionsPanel, useReportedTotal } from './Analysis';
import { type Direction, type FlowMeasure, flowRows, flowYears, partnerRows, partnerValues, shareText, TOP_CHOICES, type TopChoice, yearOf } from './partners';

export interface PartnersProps {
  release: LoadedRelease;
  series: Series;
  item: string;
  direction: Direction;
  measure: FlowMeasure;
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

const NO_FILLS: ReadonlyMap<string, MapFill> = new Map<string, MapFill>();

export function Partners({ release, series, item, direction, measure, view, update }: PartnersProps) {
  const { t, lang } = useLang();
  const reporter = view.geography;
  const hasTrade = tradeItems(release).has(item);
  const viewYear = yearOf(view.period);
  const result = useTradeRows(hasTrade ? item : null, reporter, viewYear);
  const [top, setTop] = useState<TopChoice>(10);
  const name = (geoId: string) => release.geoById.get(geoId)?.label[lang] ?? geoId;
  const headingId = 'trade-partners-heading';

  let body: ReactNode;
  // Aggregates and other items outside the trade scope have no partner data in any release.
  if (tradeItems(release).size === 0 && TRADE_SCOPE_ITEMS.includes(item))
    body = (
      <StateMessage kind="withheld" role="note" title={t('trade.partners.withheldTitle')} data-testid="partners-bilateral-absent">
        <p>{t('trade.partners.withheldLead')}</p>
        <ul>
          <li data-testid="partners-flow-map-absent">{t('trade.partners.flowMapAbsent')}</li>
          <li data-testid="partners-table-absent">{t('trade.partners.tableAbsent')}</li>
          <li data-testid="partners-regions-absent">{t('trade.partners.regionsAbsent')}</li>
          <li data-testid="partners-csv-absent">{t('trade.partners.csvAbsent')}</li>
        </ul>
        <TradeMatrixReason />
      </StateMessage>
    );
  else if (!hasTrade) body = <StateMessage kind="empty" data-testid="partners-none">{t('trade.partners.notInRelease')}</StateMessage>;
  else if (!reporter) body = <p data-testid="partners-choose">{t('trade.partners.choose')}</p>;
  else if (result.status === 'error') body = <StateMessage kind="error" role="status">{t(`data.errors.${result.error}`)}</StateMessage>;
  else if (result.status !== 'ready') body = <p role="status">{t('trade.partners.loading')}</p>;
  else {
    const rows = result.trade.rows;
    const year = viewYear ?? flowYears(rows, direction, measure).at(-1) ?? null;
    const shown = year === null ? [] : flowRows(rows, year, direction, measure);
    if (year === null || shown.length === 0) {
      body = (
        <p data-testid="partners-empty">
          {t(`trade.partners.empty.${direction}`, {
            reporter: name(reporter),
            year: year ?? '',
          })}
          {result.trade.files.length === 0 && ` ${t('trade.partners.noFiles')}`}
        </p>
      );
    } else {
      body = (
        <PartnerFlows
          release={release}
          series={series}
          reporter={reporter}
          year={year}
          years={flowYears(rows, direction, measure)}
          rows={shown}
          item={item}
          direction={direction}
          measure={measure}
          top={top}
          setTop={setTop}
          view={view}
          update={update}
        />
      );
    }
  }

  return (
    <section className="trade__partners" aria-labelledby={headingId} data-testid="trade-partners">
      <h2 id={headingId}>{reporter ? t('trade.partners.headingOf', { reporter: name(reporter) }) : t('trade.partners.heading')}</h2>
      {body}
    </section>
  );
}

interface FlowsProps {
  release: LoadedRelease;
  series: Series;
  reporter: string;
  year: number;
  years: number[];
  rows: TradeObservation[];
  item: string;
  direction: Direction;
  measure: FlowMeasure;
  top: TopChoice;
  setTop: (n: TopChoice) => void;
  view: ViewState;
  update: PartnersProps['update'];
}

function PartnerFlows({ release, series, reporter, year, years, rows, item, direction, measure, top, setTop, view, update }: FlowsProps) {
  const { t, lang } = useLang();
  const [showAllChosen, setShowAll] = useState(false);
  const total = useReportedTotal(series, reporter, year);
  const totalValue = total.status === 'ready' ? (total.observation?.numeric_value ?? null) : null;
  const scheme = useColourScheme();
  const geometry = useGeometry();
  const name = (geoId: string) => release.geoById.get(geoId)?.label[lang] ?? geoId;
  const values = useMemo(() => partnerValues(rows, release.geoById), [rows, release]);
  const ranked = useMemo(() => topPartners(reporter, values, top), [reporter, values, top]);
  const byPartner = useMemo(() => new Map(rows.map((r) => [r.partner_geo_id ?? '', r])), [rows]);
  const allRows = useMemo(() => partnerRows(reporter, rows, release.geoById, totalValue), [reporter, rows, release, totalValue]);
  const rankOf = useMemo(() => new Map(allRows.flatMap((r) => (r.rank === null ? [] : [[r.observation.partner_geo_id, r.rank] as const]))), [allRows]);
  // With no ranked partner, every row is shown: the table is then the only account of the flow.
  const showAll = showAllChosen || ranked.top.length === 0;
  const rowOf = useMemo(() => new Map(allRows.map((r) => [r.observation.partner_geo_id, r])), [allRows]);
  const unit = rows[0]?.unit.code ?? series.unit.code;
  // The filter reads partner names over every partner row, so a name outside the top partners is found; the
  // top/all control below stays as it was. A filtered table lists its matches in the all-partners layout.
  const nameOfRow = useCallback((r: (typeof allRows)[number]) => release.geoById.get(r.observation.partner_geo_id ?? '')?.label[lang] ?? r.observation.partner_geo_id ?? '', [release, lang]);
  const win = useTableWindow(allRows, nameOfRow, Number.POSITIVE_INFINITY);
  const filtering = win.query.trim() !== '';
  const listAll = showAll || filtering;
  // Bars on the value column, scaled to the largest of all partner rows; none if any value is negative or the
  // rows are in different units, and none for a row without a number (`barShares`).
  const bars = useMemo(() => {
    const shares = barShares(allRows.map((r) => ({ value: hasNumber(r.observation) ? r.observation.numeric_value : null, unit: r.observation.unit.code })));
    return shares ? new Map(allRows.map((r, i) => [r.observation.partner_geo_id ?? '', shares[i] ?? null])) : null;
  }, [allRows]);
  const valueText = (o: TradeObservation | undefined) => formatObservationValue(o, lang, unit, { digits: 0 });
  const selected = view.partner;

  const collection = geometry.status === 'ready' ? (geometry.geometry?.collection ?? null) : null;
  const points = useMemo(() => {
    const out = new Map<string, LonLat>();
    if (collection) for (const a of areaAnchors(collection)) if (a.geoId && !out.has(a.geoId)) out.set(a.geoId, [a.lon, a.lat]);
    return out;
  }, [collection]);

  const describePartner = (geoId: string): string => {
    const rank = rankOf.get(geoId);
    const value = valueText(byPartner.get(geoId));
    return rank ? t('trade.partners.tipRank', { name: name(geoId), value, rank }) : t('trade.partners.tip', { name: name(geoId), value });
  };

  const overlay: FlowOverlay | null = useMemo(() => {
    const origin = points.get(reporter);
    if (!origin) return null;
    const partners = ranked.top.flatMap((p) => {
      const at = points.get(p.partner_geo_id);
      return at ? [{ geoId: p.partner_geo_id, lonLat: at, value: p.value }] : [];
    });
    return {
      reporter: { geoId: reporter, lonLat: origin, name: name(reporter) },
      lines: flowLines(origin, partners, direction).map((l) => ({
        ...l,
        name: name(l.geoId),
        valueText: valueText(byPartner.get(l.geoId)),
      })),
      selected,
      onPartner: (geoId: string) => update({ partner: geoId }),
      describe: describePartner,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the texts follow lang, which every input above already changes with
  }, [points, reporter, ranked, direction, selected, byPartner, lang, update]);

  const describeArea = (f: BoundaryFeature): string => {
    const geoId = f.properties.geo_id;
    const label = (geoId ? release.geoById.get(geoId)?.label[lang] : undefined) ?? f.properties.name?.[lang] ?? t('map.unnamed');
    if (!geoId) return label;
    if (geoId === reporter) return t('trade.partners.tipReporter', { name: label });
    if (byPartner.has(geoId)) return describePartner(geoId);
    return t('trade.partners.tipNone', { name: label });
  };

  const missing = values.filter((v) => v.value === null && v.geo_type !== 'aggregate' && v.geo_type !== 'custom').length;
  const selfPair = byPartner.get(reporter);
  const historical = values.filter((v) => v.geo_type === 'historical').length;
  const excluded = values.filter((v) => v.geo_type === 'aggregate' || v.geo_type === 'custom').length;
  const lite = lowBandwidthOn(view, saveDataRequested());
  const flowName = series.label[lang];
  const source = release.sourceById.get(rows[0]?.source_release_id ?? '');

  return (
    <>
      <p data-testid="partners-direction">
        {t(`trade.partners.direction.${direction}`, {
          reporter: name(reporter),
          year,
        })}
      </p>
      <div className="trade__choices">
        <fieldset>
          <legend>{t('trade.partners.topLabel')}</legend>
          {TOP_CHOICES.map((n) => (
            <label key={n}>
              <input type="radio" name="trade-top" value={n} checked={top === n} onChange={() => setTop(n)} data-testid={`trade-top-${n}`} /> {n}
            </label>
          ))}
        </fieldset>
        {years.length > 1 && (
          <label className="trade__year">
            {t('trade.partners.year')}{' '}
            <select value={year} onChange={(e) => update({ period: e.target.value })} data-testid="partners-year">
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {ranked.top.length === 0 ? (
        <p data-testid="partners-unidentified">
          {t('trade.partners.noneIdentified', {
            reporter: name(reporter),
            year,
          })}
        </p>
      ) : collection && overlay ? (
        <>
          <GeoMap
            collection={collection}
            fills={NO_FILLS}
            colours={[]}
            scheme={scheme}
            selected={selected}
            onSelect={(geoId) => update({ partner: geoId })}
            describe={describeArea}
            label={t('trade.partners.mapLabel', {
              flow: flowName,
              reporter: name(reporter),
              year,
            })}
            flows={overlay}
            startSimple={lite}
          />
          <ImageExportButtons
            kind="map"
            testIdPrefix="export-flow-map"
            onExport={async (format) => {
              const { exportMapImage } = await import('@/ui/exportImage');
              const palette = PALETTES.light;
              const hasDisputed = collection.features.some((f) => f.properties.treatment === 'disputed_no_value');
              const swatches: ExportLegendSwatch[] = [
                { label: name(reporter), colour: palette.selected },
                { label: `${t('trade.partners.topLabel')}: ${ranked.top.length}`, colour: palette.flow },
                { label: t('map.noData'), colour: palette.noData },
                ...(hasDisputed ? [{ label: t('map.disputed'), hatch: 'disputed' as const }] : []),
              ];
              const captionLines = buildSeriesCaptionLines({
                kind: 'map',
                release,
                seriesList: [series],
                title: t('trade.partners.mapLabel', { flow: flowName, reporter: name(reporter), year }),
                unit,
                periods: String(year),
                observedSourceIds: new Set(rows.map((r) => r.source_release_id)),
                geometry: geometry.status === 'ready' ? geometry.geometry : null,
                bilateral: true,
                lang,
                t,
              });
              await exportMapImage({
                format,
                fileName: imageFileName(release.pointer.release_id, release.manifest.synthetic, `tm_${item}_${reporter}_${year}_${direction}_flows`, format),
                collection,
                fills: NO_FILLS,
                colours: [],
                scheme: 'light',
                selected,
                flows: overlay,
                title: t('trade.partners.mapLabel', { flow: flowName, reporter: name(reporter), year }),
                subtitle: unit,
                legend: { swatches },
                captionLines,
              });
            }}
          />
        </>
      ) : (
        geometry.status === 'ready' && <p data-testid="partners-no-map">{t('trade.partners.noMap')}</p>
      )}
      {ranked.top.length > 0 && (
        <p data-testid="partners-omitted">
          {ranked.omittedPartners === 0
            ? t('trade.partners.allShown', { count: ranked.top.length })
            : t('trade.partners.omitted', {
                shown: ranked.top.length,
                count: ranked.omittedPartners,
                share: shareText(ranked.omittedShare, lang),
              })}
        </p>
      )}
      <ul className="trade__notes" data-testid="partners-notes">
        {selfPair && (
          <li>
            {t('trade.partners.selfPair', {
              reporter: name(reporter),
              value: valueText(selfPair),
            })}
          </li>
        )}
        {historical > 0 && <li>{t('trade.partners.historical', { count: historical })}</li>}
        {missing > 0 && <li>{t('trade.partners.missing', { count: missing })}</li>}
        {excluded > 0 && <li>{t('trade.partners.excluded', { count: excluded })}</li>}
      </ul>
      {allRows.length > 0 && (
        <>
          {ranked.top.length > 0 && allRows.length > ranked.top.length && (
            <Button aria-expanded={showAll} aria-controls="trade-partner-table" onClick={() => setShowAll(!showAll)} data-testid="partners-show-all">
              {showAll ? t('trade.partners.showTop') : t('trade.partners.showAll', { count: allRows.length })}
            </Button>
          )}
          <TableTools win={win} controls="trade-partner-table" />
          {filtering && win.matched.length === 0 ? (
            <TableEmpty query={win.query} />
          ) : (
            <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="trade-partner-caption" id="trade-partner-table">
              <table data-testid="partner-table" data-mode={showAll ? 'all' : 'top'} data-filtered={filtering ? 'true' : undefined}>
                <caption id="trade-partner-caption">
                  {t(listAll ? 'trade.partners.allCaption' : 'trade.partners.caption', {
                    flow: flowName,
                    reporter: name(reporter),
                    year,
                  })}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{t('trade.partners.rank')}</th>
                    <th scope="col">{t('trade.partners.partner')}</th>
                    {listAll && <th scope="col">{t('trade.partners.role')}</th>}
                    <th scope="col">{t('trade.partners.value', { unit })}</th>
                    <th scope="col">{t('trade.partners.share')}</th>
                    <th scope="col">{t('trade.partners.shareTotal')}</th>
                    <th scope="col">{t('trade.partners.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(filtering ? win.matched : showAll ? allRows : ranked.top.flatMap((p) => rowOf.get(p.partner_geo_id) ?? [])).map((r) => {
                    const o = r.observation;
                    const geoId = o.partner_geo_id;
                    const isSelected = geoId === selected;
                    const pickable = r.role === 'identified';
                    return (
                      <tr key={geoId} aria-current={isSelected ? 'true' : undefined} data-partner={geoId} data-role={r.role}>
                        <td>{r.rank ?? ''}</td>
                        <th scope="row">
                          {pickable ? (
                            <button type="button" className="link-button" onClick={() => update({ partner: geoId })} aria-pressed={isSelected}>
                              {name(geoId)}
                            </button>
                          ) : (
                            name(geoId)
                          )}
                        </th>
                        {listAll && <td>{t(`trade.partners.roles.${r.role}`)}</td>}
                        <td className="num">
                          {formatObservationValue(o, lang, '', { digits: 0 })}
                          {bars?.get(geoId ?? '') != null && <TableBar share={bars.get(geoId ?? '') as number} />}
                        </td>
                        <td className="num">{shareText(r.shareOfIdentified, lang)}</td>
                        <td className="num">{shareText(r.shareOfTotal, lang)}</td>
                        <td>
                          {t(`status.${o.status}`)}
                          {o.flags.length > 0 && ` (${o.flags.join(', ')})`}
                        </td>
                      </tr>
                    );
                  })}
                  {!listAll && ranked.omittedPartners > 0 && (
                    <tr data-testid="partners-other">
                      <td />
                      <th scope="row">
                        {t('trade.partners.other', {
                          count: ranked.omittedPartners,
                        })}
                      </th>
                      <td className="num">{formatNumber(ranked.omitted, lang, { digits: 0 })}</td>
                      <td className="num">{shareText(ranked.omittedShare, lang)}</td>
                      <td className="num">{shareText(totalValue !== null && totalValue > 0 ? (100 * ranked.omitted) / totalValue : null, lang)}</td>
                      <td>{t('trade.partners.sum')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <PartnerDownload release={release} series={series} reporter={reporter} year={year} direction={direction} measure={measure} rows={allRows} total={totalValue} />
        </>
      )}
      <CoveragePanel reporter={reporter} reporterName={name(reporter)} year={year} values={values} total={total} unit={unit} />
      <MirrorPanel
        release={release}
        item={item}
        itemLabel={series.item.label[lang]}
        reporter={reporter}
        partner={selected}
        year={year}
        direction={direction}
        measure={measure}
        own={selected ? (byPartner.get(selected) ?? null) : null}
        unit={unit}
      />
      <RegionsPanel release={release} item={item} year={year} direction={direction} measure={measure} flowName={flowName} unit={unit} />
      {source && (
        <p className="indicator__note" data-testid="partners-source">
          {t('trade.partners.source', {
            source: t('valueCard.sourceText', {
              source: source.domain ? `${source.publisher} ${source.domain}` : source.publisher,
              edition: source.edition,
            }),
          })}
        </p>
      )}
    </>
  );
}
