// Wording shared by the indicator view's value and change sections.
import { formatNumber, type Lang, type useLang } from "@/i18n";
import type { Classes } from "./model";

export type T = ReturnType<typeof useLang>["t"];

/** Legend labels for the classes, lowest first. */
export function rangeLabels(classes: Classes, lang: Lang, t: T): string[] {
  const f = (n: number | null) => formatNumber(n, lang);
  const { breaks, count, min, max } = classes;
  if (count === 0) return [];
  if (count === 1) return [t("map.range.single", { from: f(min), to: f(max) })];
  return Array.from({ length: count }, (_, i) => {
    if (i === 0) return t("map.range.first", { to: f(breaks[0] ?? null) });
    if (i === count - 1)
      return t("map.range.last", { from: f(breaks[i - 1] ?? null) });
    return t("map.range.middle", {
      from: f(breaks[i - 1] ?? null),
      to: f(breaks[i] ?? null),
    });
  });
}
