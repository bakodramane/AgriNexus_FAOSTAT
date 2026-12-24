// Food-balance dependency panel (M3-09; P-TR-07, OV-20): for the selected area, the food-balance group the
// commodity stands for, with production, imports, exports, stock variation, and domestic supply as FAOSTAT
// publishes them (FBS, thousand tonnes), and the derived import dependency and self-sufficiency (Food Trade
// Navigator's definitions). Values above 100 % are kept. The panel states that the ratios describe the
// group, which items share it, and that they are not FAOSTAT's cereal import dependency ratio (OV-14). A
// commodity with no group says why. Missing is not zero: an empty value reads as missing, with its status.
// The table's seven series load only when the reader opens it, so the flow map above is not delayed.
import { useState } from 'react';
import type { Observation, Series, ViewState } from '@/core';
import { type LoadedRelease, useSeries } from '@/data';
import { formatObservationValue, useLang } from '@/i18n';
import { Menu } from '@/ui/Menu';
import { FOOD_BALANCE_ROLES, type FoodBalanceRole, isRatio, type LinkFor, pickYear, RATIO_ROLES, rolesOf } from './foodBalance';
import { yearOf } from './partners';
import { StateMessage } from '@/ui';

export interface FoodBalanceProps {
  release: LoadedRelease;
  linked: LinkFor;
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

/** One series per role, each hook called once in a fixed order; an absent role loads nothing. */
function useRoleSeries(series: Partial<Record<FoodBalanceRole, string>>) {
  const production = useSeries(series.production ?? null);
  const imports = useSeries(series.imports ?? null);
  const exports = useSeries(series.exports ?? null);
  const stockVariation = useSeries(series.stock_variation ?? null);
  const domesticSupply = useSeries(series.domestic_supply ?? null);
  const importDependency = useSeries(series.import_dependency ?? null);
  const selfSufficiency = useSeries(series.self_sufficiency ?? null);
  const results = [production, imports, exports, stockVariation, domesticSupply, importDependency, selfSufficiency];
  return FOOD_BALANCE_ROLES.map((role, i) => ({ role, result: results[i] as (typeof results)[number] }));
}

function itemName(release: LoadedRelease, item: string, lang: 'en' | 'fr'): string {
  const s = release.series.find((x) => x.domain === 'TCL' && x.item.code === item);
  return s?.item.label?.[lang] ?? item;
}

export function FoodBalancePanel({ release, linked, view, update }: FoodBalanceProps) {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const { item, link } = linked;
  const roles = rolesOf(link);
  const area = view.geography;
  const headingId = 'trade-food-balance-heading';
  const tableId = 'trade-food-balance-body';
  const anySeries = roles[0] ? release.seriesById.get(roles[0].seriesId) : undefined;
  const groupName = anySeries?.item.label?.[lang] ?? link.group_code ?? '';
  const name = itemName(release, item, lang);

  let body;
  if (link.group_code === null) {
    body = <p data-testid="food-balance-none">{link.note ? link.note[lang] : t('trade.foodBalance.noGroup', { item: name })}</p>;
  } else if (roles.length === 0) {
    body = <p data-testid="food-balance-not-in-release">{t('trade.foodBalance.notInRelease')}</p>;
  } else if (!area) {
    body = <p data-testid="food-balance-choose">{t('trade.foodBalance.choose')}</p>;
  } else {
    const areaName = release.geoById.get(area)?.label[lang] ?? area;
    body = (
      <>
        <Menu
          label={t(open ? 'trade.foodBalance.close' : 'trade.foodBalance.open', { area: areaName })}
          open={open}
          onOpenChange={setOpen}
          panelId={tableId}
          triggerTestId="food-balance-open"
        >
          <FoodBalanceTable release={release} link={link} area={area} areaName={areaName} groupName={groupName} period={view.period} />
        </Menu>
      </>
    );
  }

  const others = link.items.filter((i) => i !== item).map((i) => itemName(release, i, lang));
  return (
    <section className="trade__food-balance" aria-labelledby={headingId} data-testid="food-balance">
      <h3 id={headingId}>{t('trade.foodBalance.heading', { group: groupName || name })}</h3>
      {link.group_code !== null && (
        <>
          <p data-testid="food-balance-group">{t('trade.foodBalance.group', { group: groupName, item: name })}</p>
          {others.length > 0 && <p data-testid="food-balance-shared">{t('trade.foodBalance.shared', { group: groupName, items: others.join(', ') })}</p>}
        </>
      )}
      {body}
      {link.group_code !== null && (
        <>
          <p data-testid="food-balance-definition">{t('trade.foodBalance.definition')}</p>
          <p data-testid="food-balance-not-fs">{t('trade.foodBalance.notFs')}</p>
          <p className="trade__choices">
            {RATIO_ROLES.map((role) => {
              const id = link.series[role];
              return id ? (
                <button key={role} type="button" onClick={() => update({ indicator: id })} data-testid={`food-balance-show-${role}`}>
                  {t(`trade.foodBalance.show.${role}`)}
                </button>
              ) : null;
            })}
          </p>
        </>
      )}
    </section>
  );
}

interface TableProps {
  release: LoadedRelease;
  link: LinkFor['link'];
  area: string;
  areaName: string;
  groupName: string;
  period: ViewState['period'];
}

function FoodBalanceTable({ release, link, area, areaName, groupName, period }: TableProps) {
  const { t, lang } = useLang();
  const roles = rolesOf(link);
  const loaded = useRoleSeries(link.series as Partial<Record<FoodBalanceRole, string>>);
  if (loaded.some((l) => l.result.status === 'error')) return <StateMessage kind="error" role="status">{t('trade.foodBalance.error')}</StateMessage>;
  if (loaded.some((l) => l.result.status === 'loading')) return <p role="status">{t('trade.foodBalance.loading')}</p>;
  const byRole = new Map<FoodBalanceRole, Map<number, Observation>>();
  const years = new Set<number>();
  for (const { role, result } of loaded) {
    const m = new Map<number, Observation>();
    for (const o of result.observations ?? []) {
      const y = o.geo_id === area ? yearOf(o.period_id) : null;
      if (y === null) continue;
      m.set(y, o);
      years.add(y);
    }
    byRole.set(role, m);
  }
  const asked = yearOf(period);
  const year = pickYear([...years], asked);
  if (year === null) return <p data-testid="food-balance-empty">{t('trade.foodBalance.empty', { area: areaName, group: groupName })}</p>;
  return (
    <>
      {asked !== null && asked !== year && <p data-testid="food-balance-other-year">{t('trade.foodBalance.otherYear', { asked, year })}</p>}
      <table data-testid="food-balance-table" data-year={year}>
        <caption>{t('trade.foodBalance.caption', { area: areaName, group: groupName, year })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('trade.foodBalance.element')}</th>
            <th scope="col">{t('trade.foodBalance.value')}</th>
            <th scope="col">{t('trade.foodBalance.status')}</th>
          </tr>
        </thead>
        <tbody>
          {roles.map(({ role, seriesId }) => {
            const s = release.seriesById.get(seriesId) as Series | undefined;
            const o = byRole.get(role)?.get(year) ?? null;
            const unit = s ? (s.unit.code === '%' ? '%' : s.unit.label[lang]) : '';
            return (
              <tr key={role} data-role={role} data-testid={`food-balance-${role}`}>
                <th scope="row">{t(`trade.foodBalance.roles.${role}`)}</th>
                <td className="num">{o ? formatObservationValue(o, lang, unit, { digits: isRatio(role) ? 1 : 0 }) : t('trade.foodBalance.noValue')}</td>
                <td>
                  {o ? t(`status.${o.status}`) : t('trade.foodBalance.notPublished')}
                  {o && o.flags.length > 0 && ` (${o.flags.join(', ')})`}
                  {o && isRatio(role) && ` ${t('trade.foodBalance.derived')}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {RATIO_ROLES.some((r) => link.series[r] && !byRole.get(r)?.get(year)) && <p data-testid="food-balance-no-ratio">{t('trade.foodBalance.noRatio')}</p>}
    </>
  );
}
