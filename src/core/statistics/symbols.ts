// Proportional symbols (P-SH-05, R-STAT-05): a circle's area is proportional to its value. Ported from
// AgriWorld ee36c4a src/maps/WorldMap.tsx (radius = sqrt(value / max) × largest radius) without its
// 1.5 px floor, and without Zero Hunger Explorer's 3.5 px floor (57f67c3 src/maps/AtlasMap.tsx): a
// floor makes small values look larger than they are, so a tiny value draws a tiny circle.

/**
 * Units that count or measure an amount (tonnes, hectares, head, people), which symbols can show.
 * Shares, rates, per-person or per-hectare ratios, indices, and prices are not amounts: summing their
 * circles in the eye means nothing, so they stay choropleth only.
 */
export function isAmountUnit(unitCode: string): boolean {
  if (unitCode === '%' || unitCode.includes('/')) return false;
  if (/^index\b/i.test(unitCode) || /\$/.test(unitCode)) return false;
  return !['°C', 'z', 'SPI'].includes(unitCode);
}

/** Radius for a value, the largest value drawn at `maxRadius`; null for no circle (zero, negative, missing). */
export function symbolRadius(value: number | null, max: number, maxRadius: number): number | null {
  if (value === null || !Number.isFinite(value) || value <= 0 || !(max > 0)) return null;
  return Math.sqrt(Math.min(value, max) / max) * maxRadius;
}
