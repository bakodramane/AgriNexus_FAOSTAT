// Colours of a comparison (M2-10, P-AG-08): five categorical slots in a fixed order, validated for light
// and dark surfaces (dataviz validator: lightness band, chroma, colour-blind and normal-vision separation;
// the light slots fall under 3:1 against the surface, so every line is named in the legend and every
// value is in the table). A colour follows its area: removing one area never repaints the others.
export const COMPARE_COLOURS = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b'],
} as const;

/** Slot of each area: kept from `previous` while the area stays, else the lowest free slot. */
export function assignSlots(picks: readonly string[], previous: ReadonlyMap<string, number>): Map<string, number> {
  const slots = new Map<string, number>();
  for (const g of picks) {
    const kept = previous.get(g);
    if (kept !== undefined) slots.set(g, kept);
  }
  for (const g of picks) {
    if (slots.has(g)) continue;
    const used = new Set(slots.values());
    let s = 0;
    while (used.has(s)) s += 1;
    slots.set(g, s);
  }
  return slots;
}
