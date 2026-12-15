// Crop thread (M3-10, R-PROF-03, R-GOAL-02): from a crop in Agriculture to the same commodity's trade, and
// back, keeping the area and the period (only the module and the indicator change). The links come from the
// release's reviewed `trade[].production` (contracts 1.13.0): the same FAOSTAT item, or a different
// commodity read beside it with a note saying how they differ. Where there is nothing to follow, it says so.
// A release without the TM matrix has no `trade[]`; the same reviewed links then apply to the production
// and trade series it publishes (M6-01, D-133).
import { productionForTrade, productionLinksWithoutMatrix, type Series, tradeForProduction, type ViewState } from '@/core';
import { memo } from 'react';
import type { LoadedRelease } from '@/data';
import { useLang } from '@/i18n';

export interface CommodityThreadProps {
  release: LoadedRelease;
  /** The series shown: a production (QCL) series in Agriculture, a trade (TCL) series in Trade. */
  series: Series;
  from: 'agriculture' | 'trade';
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

const PRODUCTION = (item: string) => `faostat.qcl.${item}.5510`;

/** The trade series a link opens: import quantity when the release has it, else the item's first TCL series. */
export function tradeSeriesOf(release: LoadedRelease, item: string): Series | null {
  return (
    release.seriesById.get(`faostat.tcl.${item}.5610`) ??
    release.series.find((s) => s.domain === 'TCL' && s.item.code === item && s.provenance_class !== 'derived') ??
    null
  );
}

// Memoised: the props change only with the release, the series, or the module, so moving the period does
// not re-render the thread (a period change measured p95 354 ms with re-renders against 169 ms without, M3-10).
export const CommodityThread = memo(function CommodityThread({ release, series, from, update }: CommodityThreadProps) {
  const { t, lang } = useLang();
  const trade = release.manifest.trade?.length
    ? release.manifest.trade
    : productionLinksWithoutMatrix((id) => release.seriesById.has(id));
  // A `trade[]` from before 1.13.0 carries no links: nothing is shown rather than a guess.
  if (!trade.some((e) => e.production)) return null;
  const item = series.item.code;
  const name = series.item.label[lang];
  const go = (module: 'agriculture' | 'trade', indicator: string) => update({ module, indicator, changeFrom: null }, 'push');
  const links: { key: string; label: string; module: 'agriculture' | 'trade'; indicator: string; note: string | null; same: boolean }[] = [];
  let empty: string | null = null;
  let reviewed: string | null = null;

  if (from === 'agriculture') {
    for (const l of tradeForProduction(trade, item)) {
      const target = tradeSeriesOf(release, l.item);
      if (!target) continue;
      links.push({
        key: l.item,
        label: t('thread.toTrade', { item: target.item.label[lang] }),
        module: 'trade',
        indicator: target.series_id,
        note: l.note ? l.note[lang] : null,
        same: l.relation === 'same',
      });
    }
    if (links.length === 0) empty = t('thread.noTrade', { item: name });
  } else {
    const p = productionForTrade(trade, item);
    for (const code of p?.items ?? []) {
      const target = release.seriesById.get(PRODUCTION(code));
      if (!target) continue;
      links.push({
        key: code,
        label: t('thread.toProduction', { item: target.item.label[lang] }),
        module: 'agriculture',
        indicator: target.series_id,
        note: p?.relation === 'related' && p.note ? p.note[lang] : null,
        same: p?.relation === 'same',
      });
    }
    if (links.length === 0) {
      empty = t('thread.noProduction', { item: name });
      reviewed = p?.note ? p.note[lang] : null;
    }
  }

  return (
    <section className="thread" aria-labelledby="thread-heading" data-testid="thread">
      <h2 id="thread-heading">{t('thread.heading', { item: name })}</h2>
      {links.length > 0 && <p className="indicator__note">{t('thread.keeps')}</p>}
      <ul>
        {links.map((l) => (
          <li key={l.key} data-testid={`thread-link-${l.key}`} data-relation={l.same ? 'same' : 'related'}>
            <button type="button" className="link-button" onClick={() => go(l.module, l.indicator)}>
              {l.label}
            </button>{' '}
            {l.same ? <span>{t('thread.same')}</span> : <span data-testid="thread-related">{t('thread.related')} {l.note}</span>}
          </li>
        ))}
      </ul>
      {empty && <p data-testid="thread-none">{empty}</p>}
      {reviewed && <p data-testid="thread-note">{reviewed}</p>}
    </section>
  );
});
