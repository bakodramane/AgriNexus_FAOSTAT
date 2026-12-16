// Reviewed trade links from config/trade.yaml for a release without the TM matrix (M6-01, D-133). The
// release builder writes `trade[]` only when it reads TM, but the crop thread and the food-balance note need
// only TCL, QCL, and FBS. tests/unit/core/trade-reviewed-links.test.ts keeps these equal to the YAML.
import type { LocalisedText } from '../contracts';
import type { ProductionLink } from './thread';

/** The traded items (config/trade.yaml `scope.items`). Item aggregates have no partner data in any release. */
export const TRADE_SCOPE_ITEMS: readonly string[] = ['15', '27', '31', '56', '162', '236', '257', '656', '661', '870', '886'];

/** Why a traded item has no food-balance group (`food_balances.unmapped`). */
export const FOOD_BALANCE_UNMAPPED_NOTES: Readonly<Record<string, LocalisedText>> = {
  '886': {
    en: 'Butter has no food-balance group of its own in FAOSTAT\'s food balances, so no dependency is shown.',
    fr: 'Le beurre n’a pas de groupe propre dans les bilans alimentaires de FAOSTAT\u202f; aucune dépendance n’est donc affichée.',
  },
};

/** Items read beside different production items, and why they differ (`production_links.related`). */
export const RELATED_PRODUCTION: Readonly<Record<string, { items: readonly string[]; note: LocalisedText }>> = {
  '31': {
    items: ['27'],
    note: {
      en: 'Milled rice has no production series in FAOSTAT. Rice production is reported as paddy (item 27), a different commodity, so the two quantities are not comparable.',
      fr: 'Le riz usiné n’a pas de série de production dans FAOSTAT. La production de riz est publiée en paddy (produit 27), un autre produit\u202f; les deux quantités ne sont donc pas comparables.',
    },
  },
  '162': {
    items: ['156'],
    note: {
      en: 'FAOSTAT\'s raw sugar production (item 162) is not in this release. Raw sugar is made from sugar cane and sugar beet; sugar cane (item 156) is a different commodity, so the two quantities are not comparable.',
      fr: 'La production de sucre brut de FAOSTAT (produit 162) ne figure pas dans cette version. Le sucre brut est tiré de la canne et de la betterave\u202f; la canne à sucre (produit 156) est un autre produit, et les deux quantités ne sont donc pas comparables.',
    },
  },
  '257': {
    items: ['254'],
    note: {
      en: 'FAOSTAT\'s palm oil production (item 257) is not in this release. Palm oil is extracted from oil palm fruit (item 254), a different commodity, so the two quantities are not comparable.',
      fr: 'La production d’huile de palme de FAOSTAT (produit 257) ne figure pas dans cette version. L’huile de palme est extraite des fruits du palmier à huile (produit 254), un autre produit\u202f; les deux quantités ne sont donc pas comparables.',
    },
  },
  '870': {
    items: ['867'],
    note: {
      en: 'Boneless cattle meat has no production series in FAOSTAT. Cattle meat production is reported with the bone (item 867), a different commodity.',
      fr: 'La viande bovine désossée n’a pas de série de production dans FAOSTAT. La production de viande bovine est publiée avec os (produit 867), un autre produit.',
    },
  },
  '886': {
    items: [],
    note: {
      en: 'FAOSTAT\'s butter production (item 886) is not in this release.',
      fr: 'La production de beurre de FAOSTAT (produit 886) ne figure pas dans cette version.',
    },
  },
};

const TOTAL_ELEMENTS = ['5610', '5622', '5910', '5922'];

/**
 * The production links of the traded items the release has totals for, by the builder's own rule
 * (pipeline/src/agrinexus/trade.py `production_links`): `same` when production is published under the item's
 * code, `related` when a reviewed pair is published, `none` otherwise, with the reviewed note if any.
 */
export function productionLinksWithoutMatrix(has: (seriesId: string) => boolean): { item_code: string; production: ProductionLink }[] {
  const published = (item: string) => has(`faostat.qcl.${item}.5510`);
  return TRADE_SCOPE_ITEMS.filter((item) => TOTAL_ELEMENTS.some((e) => has(`faostat.tcl.${item}.${e}`))).map((item) => {
    if (published(item)) return { item_code: item, production: { relation: 'same', items: [item], note: null } };
    const reviewed = RELATED_PRODUCTION[item];
    if (!reviewed) return { item_code: item, production: { relation: 'none', items: [], note: null } };
    const items = reviewed.items.filter(published);
    return { item_code: item, production: { relation: items.length > 0 ? 'related' : 'none', items, note: reviewed.note } };
  });
}
