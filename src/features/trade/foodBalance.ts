// Food-balance dependency for a traded commodity (M3-09; P-TR-07, OV-20). The release links each traded item
// to the FAOSTAT food-balance group (FBS) it stands for, with the series that describe the group: production,
// imports, exports, domestic supply, and stock variation (thousand tonnes), and the derived import dependency
// and self-sufficiency (Food Trade Navigator's foodRatios; config/derived.yaml). The ratios describe the
// group, which is wider than the traded item, and are never FAOSTAT's cereal import dependency ratio (FS
// 21035, OV-14). Pure functions over the manifest, tested without a browser.
import type { ReleaseManifest } from '@/core';

type Commodity = NonNullable<ReleaseManifest['trade']>[number];
export type FoodBalanceLink = NonNullable<Commodity['food_balance']>;

/** The order rows are shown in; quantities first, then the two derived ratios. */
export const FOOD_BALANCE_ROLES = [
  'production',
  'imports',
  'exports',
  'stock_variation',
  'domestic_supply',
  'import_dependency',
  'self_sufficiency',
] as const;
export type FoodBalanceRole = (typeof FOOD_BALANCE_ROLES)[number];
export const RATIO_ROLES = ['import_dependency', 'self_sufficiency'] as const;
export type RatioRole = (typeof RATIO_ROLES)[number];
export const isRatio = (role: FoodBalanceRole): role is RatioRole => (RATIO_ROLES as readonly string[]).includes(role);

const FBS_SERIES = /^(?:faostat\.fbs\.([0-9]+)\.[0-9]+|derived\.(?:import_dependency|self_sufficiency)\.fbs\.([0-9]+))$/;

/** The food-balance group of a series of the FBS domain or of its derived ratios; null for any other series. */
export function fbsGroupOf(seriesId: string): string | null {
  const m = FBS_SERIES.exec(seriesId);
  return m ? (m[1] ?? m[2] ?? null) : null;
}

export interface LinkFor {
  /** The traded item the panel is about (the selected commodity, or the first item sharing the group). */
  item: string;
  link: FoodBalanceLink;
}

/**
 * The food-balance link to show: the traded item's own when a trade series is selected, or the group's when a
 * food-balance series is. Null when the release has no link (no FBS series, or an item outside the trade scope).
 */
export function linkFor(trade: ReleaseManifest['trade'], item: string | null, seriesId: string): LinkFor | null {
  const entries = trade ?? [];
  if (item !== null) {
    const e = entries.find((t) => t.item_code === item);
    return e?.food_balance ? { item, link: e.food_balance } : null;
  }
  const group = fbsGroupOf(seriesId);
  if (group === null) return null;
  const e = entries.find((t) => t.food_balance?.group_code === group);
  return e?.food_balance ? { item: e.item_code, link: e.food_balance } : null;
}

/** The roles the release has a series for, in display order. */
export function rolesOf(link: FoodBalanceLink): { role: FoodBalanceRole; seriesId: string }[] {
  const series = link.series as Partial<Record<FoodBalanceRole, string>>;
  return FOOD_BALANCE_ROLES.flatMap((role) => (series[role] ? [{ role, seriesId: series[role] }] : []));
}

/** The year to show: the asked year if any series has a value for it, else the latest year with any value. */
export function pickYear(years: readonly number[], asked: number | null): number | null {
  if (years.length === 0) return null;
  if (asked !== null && years.includes(asked)) return asked;
  return Math.max(...years);
}
