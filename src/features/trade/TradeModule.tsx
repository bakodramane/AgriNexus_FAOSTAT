// Trade & Markets module, national totals (R-MOD-01; P-TR-01, P-TR-08, P-TR-10, P-TR-11; M3-06): each area's
// TCL imports and exports, and the derived balance and unit value, in the shared indicator view (map,
// rankings, table, trend, and change). A flow and a measure are chosen beside the theme and commodity
// pickers; each choice selects another series of the same commodity, so the URL keeps one indicator. The
// trend states compound annual growth with its missing years, and values in dollars are said to be nominal.
// Below the indicator view, the selected area's partners for an import or export total: a flow map and a table
// (M3-07, ./PartnersSection.tsx). Then the food balance of the commodity's FAOSTAT group, with import dependency and
// self-sufficiency (M3-09, ./FoodBalancePanel.tsx), also shown when a food-balance series is selected, and the link
// to the same commodity's production (crop thread, M3-10). The view state comes from the shell as props (D-18).
import { useMemo } from 'react';
import type { Series, ViewState } from '@/core';
import { type LoadedRelease, tradeItems, useReleaseState } from '@/data';
import { useLang } from '@/i18n';
import { chooseSeries, CommodityThread, IndicatorView, moduleSeries } from '@/ui';
import './trade.css';
import { FoodBalancePanel } from './FoodBalancePanel';
import { linkFor } from './foodBalance';
import { Partners } from './PartnersSection';
import { combines, FLOWS, inDollars, type Measure, MEASURES, sibling, switchTo, tradeKey, type TradeKey } from './model';

export interface TradeProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function TradeModule({ view, update }: TradeProps) {
  const { release } = useReleaseState();
  if (!release) return null; // the shell reports loading and errors
  return <Trade release={release} view={view} update={update} />;
}

function Trade({ release, view, update }: TradeProps & { release: LoadedRelease }) {
  const { t } = useLang();
  const options = useMemo(() => moduleSeries(release.series, 'trade'), [release]);
  const series = chooseSeries(view.indicator, options, 'trade');
  if (!series) return <p data-testid="trade-empty">{t('trade.noSeries')}</p>;
  const key = tradeKey(series);
  const linked = linkFor(release.manifest.trade, key?.item ?? null, series.series_id, (id) => release.seriesById.has(id));
  const bilateralAbsent = tradeItems(release).size === 0;
  return (
    <div className="indicator" data-testid="trade">
      <p>{t('trade.intro')}</p>
      {key && <FlowMeasure options={options} current={key} onPick={(id) => update({ indicator: id })} />}
      <p data-testid="trade-reported">{t('trade.reported')}</p>
      {inDollars(series) && <p data-testid="trade-nominal">{t('trade.nominal')}</p>}
      <IndicatorView module="trade" release={release} series={series} options={options} view={view} update={update} growth bilateralAbsent={bilateralAbsent} />
      {key && (key.flow === 'import' || key.flow === 'export') && (key.measure === 'quantity' || key.measure === 'value') && (
        <Partners release={release} series={series} item={key.item} direction={key.flow} measure={key.measure} view={view} update={update} />
      )}
      {linked && <FoodBalancePanel release={release} linked={linked} view={view} update={update} />}
      {key && <CommodityThread release={release} series={series} from="trade" update={update} />}
    </div>
  );
}

interface FlowMeasureProps {
  options: readonly Series[];
  current: TradeKey;
  onPick: (seriesId: string) => void;
}

function FlowMeasure({ options, current, onPick }: FlowMeasureProps) {
  const { t } = useLang();
  const measureAvailable = (m: Measure) => sibling(options, current.item, current.flow, m) !== null;
  return (
    <div className="trade__choices" data-testid="trade-choices">
      <fieldset>
        <legend>{t('trade.flowLabel')}</legend>
        {FLOWS.map((flow) => {
          const target = switchTo(options, current, { flow });
          return (
            <label key={flow}>
              <input
                type="radio"
                name="trade-flow"
                value={flow}
                checked={current.flow === flow}
                disabled={!target}
                onChange={() => target && onPick(target.series_id)}
                data-testid={`trade-flow-${flow}`}
              />{' '}
              {t(`trade.flows.${flow}`)}
              {!target && ` (${t('trade.unavailable')})`}
            </label>
          );
        })}
      </fieldset>
      <fieldset>
        <legend>{t('trade.measureLabel')}</legend>
        {MEASURES.map((measure) => {
          const available = combines(current.flow, measure) && measureAvailable(measure);
          return (
            <label key={measure}>
              <input
                type="radio"
                name="trade-measure"
                value={measure}
                checked={current.measure === measure}
                disabled={!available}
                onChange={() => {
                  const target = sibling(options, current.item, current.flow, measure);
                  if (target) onPick(target.series_id);
                }}
                data-testid={`trade-measure-${measure}`}
              />{' '}
              {t(`trade.measures.${measure}`)}
              {!available && ` (${t('trade.unavailable')})`}
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
