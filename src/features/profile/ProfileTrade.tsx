// Profile trade section (M3-10; R-PROF-01, R-PROF-02, P-PR-01): one commodity at a time for the profile's
// area. Cards for imports, exports, the value balance, and the food-balance ratios of the commodity's group,
// each the latest value with its own period; then the main suppliers in the year of the latest import value,
// with their shares of the total the area itself reports (FAOSTAT TCL), never of a partner sum alone.
// The commodity shown first is the one with the largest latest import value (`defaultTradeItem`).
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { FBS_GROUP_BY_TRADE_ITEM, fbsGroupForTradeItem, hasNumber, numericOrNull, partnerBreakdown, type PartnerValue, type Series, share, topPartners, type ViewState } from '@/core';
import { type LatestValue, type LoadedRelease, tradeItems, useLatestValues, useTradeRows } from '@/data';
import { formatNumber, formatPercent, useLang } from '@/i18n';
import { StateMessage, TradeMatrixReason, ValueCard } from '@/ui';
import { defaultTradeItem, importValueId, tradeCardIds, tradeCardIdsWithoutBilateral } from './model';

export const TOP_SUPPLIERS = 5;

interface Props {
  release: LoadedRelease;
  geoId: string;
  areaName: string;
  holdOlder: boolean;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
  /** Optional notification of the active commodity's card ids for full-profile CSV export (M5-04). */
  onActiveTradeCards?: (cardIds: string[]) => void;
}

const yearOf = (periodId: string | undefined): number | null => (periodId && /^\d{4}$/.test(periodId) ? Number(periodId) : null);

export function ProfileTrade({ release, geoId, areaName, holdOlder, update, onActiveTradeCards }: Props) {
  const { t, lang } = useLang();
  const entries = useMemo(() => release.manifest.trade ?? [], [release]);
  const items = useMemo(() => entries.length > 0
    ? entries.map((e) => e.item_code)
    : release.series.filter((s) => s.domain === 'TCL' && s.element?.code === '5622'
      && (s.item.code in FBS_GROUP_BY_TRADE_ITEM || s.item.code === '886')).map((s) => s.item.code), [entries, release]);
  const itemLabel = (item: string) => release.series.find((s) => s.domain === 'TCL' && s.item.code === item)?.item.label[lang] ?? item;
  const rankIds = useMemo(() => items.map(importValueId), [items]);
  const ranking = useLatestValues(rankIds, geoId, holdOlder);
  const ranked = rankIds.every((id) => ranking.get(id)?.status !== 'loading');
  const [picked, setPicked] = useState<string | null>(null);
  const fallback = ranked ? defaultTradeItem(items, new Map(rankIds.map((id) => [id, ranking.get(id)?.observation ?? null])), itemLabel) : null;
  const item = picked && items.includes(picked) ? picked : fallback;
  const entry = entries.find((e) => e.item_code === item);
  const cardIds = useMemo(() => entry
    ? tradeCardIds(entry, (id) => release.seriesById.has(id))
    : item ? tradeCardIdsWithoutBilateral(item, fbsGroupForTradeItem(item), (id) => release.seriesById.has(id)) : [], [entry, item, release]);
  const cards = useLatestValues(cardIds, geoId, holdOlder);

  useEffect(() => {
    onActiveTradeCards?.(cardIds);
  }, [cardIds, onActiveTradeCards]);

  let body: ReactNode;
  if (items.length === 0) body = <p data-testid="profile-trade-none">{t('profile.trade.none')}</p>;
  else if (!item) body = <p role="status">{t('data.loading')}</p>;
  else {
    const importValue = cards.get(importValueId(item));
    body = (
      <>
        <div className="profile__controls">
          <label>
            {t('profile.trade.commodityLabel')}{' '}
            <select value={item} onChange={(e) => setPicked(e.target.value)} data-testid="profile-trade-item">
              {items.map((i) => (
                <option key={i} value={i}>
                  {itemLabel(i)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {picked === null && <p className="indicator__note">{t('profile.trade.defaultNote', { area: areaName })}</p>}
        <ul className="value-cards">
          {cardIds.map((id) => {
            const series = release.seriesById.get(id) as Series;
            return (
              <li key={id}>
                <ValueCard series={series} release={release} geoId={geoId} latest={cards.get(id)} noValue={t('profile.noValue')} showArea={false} module="trade">
                  <button type="button" onClick={() => update({ module: 'trade', indicator: id, period: null, changeFrom: null })}>
                    {t('profile.open', { module: t('modules.trade') })}
                  </button>
                </ValueCard>
              </li>
            );
          })}
        </ul>
        {(entry?.food_balance?.group_code || fbsGroupForTradeItem(item)) && <p className="indicator__note">{t('profile.trade.groupNote')}</p>}
        <Suppliers release={release} geoId={geoId} areaName={areaName} item={item} itemName={itemLabel(item)} total={importValue} />
      </>
    );
  }
  return (
    <section aria-labelledby="profile-trade" data-testid="profile-section-trade">
      <h2 id="profile-trade">{t('profile.trade.heading')}</h2>
      <p className="indicator__note">{t(entries.length === 0 ? 'profile.trade.introNoBilateral' : 'profile.trade.intro')}</p>
      {body}
    </section>
  );
}

interface SuppliersProps {
  release: LoadedRelease;
  geoId: string;
  areaName: string;
  item: string;
  itemName: string;
  /** The area's latest import value (TCL): the year and the total the shares are of. */
  total: LatestValue | undefined;
}

function Suppliers({ release, geoId, areaName, item, itemName, total }: SuppliersProps) {
  const { t, lang } = useLang();
  const o = total?.observation ?? null;
  const year = yearOf(o?.period_id);
  const hasTrade = tradeItems(release).has(item);
  const result = useTradeRows(hasTrade && year !== null ? item : null, geoId, year);
  const unit = release.seriesById.get(importValueId(item))?.unit.label[lang] ?? '';
  const headingId = 'profile-suppliers';

  let body: ReactNode;
  if (total?.status === 'loading') body = <p role="status">{t('data.loading')}</p>;
  else if (!hasTrade) body = (
      <StateMessage kind="withheld" data-testid="profile-suppliers-bilateral-absent">
        <p>{t('profile.trade.suppliers.bilateralAbsent')}</p>
        <TradeMatrixReason />
      </StateMessage>
    );
  else if (year === null) body = <StateMessage kind="empty" data-testid="profile-suppliers-none">{t('profile.trade.suppliers.noTotal', { area: areaName, item: itemName })}</StateMessage>;
  else if (result.status === 'error') body = <StateMessage kind="error" role="status">{t(`data.errors.${result.error}`)}</StateMessage>;
  else if (result.status !== 'ready') body = <p role="status">{t('data.loading')}</p>;
  else {
    const period = String(year);
    const values: PartnerValue[] = result.trade.rows
      .filter((r): r is typeof r & { partner_geo_id: string } => r.period_id === period && r.direction === 'import' && r.measure === 'value' && r.partner_geo_id !== null)
      .map((r) => ({ partner_geo_id: r.partner_geo_id, geo_type: release.geoById.get(r.partner_geo_id)?.geo_type ?? 'custom', value: r.numeric_value }));
    const reported = o && hasNumber(o) ? numericOrNull(o) : null;
    const top = topPartners(geoId, values, TOP_SUPPLIERS).top;
    const cover = partnerBreakdown(geoId, values, reported).coverage;
    if (top.length === 0) body = <p data-testid="profile-suppliers-empty">{t('profile.trade.suppliers.empty', { area: areaName, year })}</p>;
    else
      body = (
        <>
          <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="profile-suppliers-caption">
          <table data-testid="profile-suppliers-table" data-year={year}>
            <caption id="profile-suppliers-caption">{t('profile.trade.suppliers.caption', { area: areaName, item: itemName, year, unit })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('profile.trade.suppliers.rank')}</th>
                <th scope="col">{t('profile.trade.suppliers.partner')}</th>
                <th scope="col">{t('profile.trade.suppliers.value', { unit })}</th>
                <th scope="col">{t('profile.trade.suppliers.share')}</th>
              </tr>
            </thead>
            <tbody>
              {top.map((p) => (
                <tr key={p.partner_geo_id} data-testid={`profile-supplier-${p.partner_geo_id}`}>
                  <td className="num">{p.rank}</td>
                  <th scope="row">{release.geoById.get(p.partner_geo_id)?.label[lang] ?? p.partner_geo_id}</th>
                  <td className="num">{formatNumber(p.value, lang)}</td>
                  <td className="num">{reported !== null && reported > 0 ? formatPercent(share(p.value, reported), lang, { digits: 1 }) : t('profile.trade.suppliers.noShare')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="indicator__note" data-testid="profile-suppliers-note">
            {t('profile.trade.suppliers.note', { area: areaName, year })}{' '}
            {cover !== null && reported !== null && reported > 0 ? t('profile.trade.suppliers.coverage', { coverage: formatPercent(cover, lang, { digits: 1 }) }) : ''}
          </p>
        </>
      );
  }
  return (
    <section aria-labelledby={headingId} data-testid="profile-suppliers">
      <h3 id={headingId}>{t('profile.trade.suppliers.heading', { item: itemName })}</h3>
      {body}
    </section>
  );
}
