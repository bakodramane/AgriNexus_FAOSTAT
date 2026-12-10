// Display units (R-DATA-11, contracts 1.4.0, M2-03). A series is stored and exported in its published unit;
// it may be shown in another unit the release offers (`display_units`, derived from the units register
// with exact factors). Conversion is for display only and reversible; values without a number stay
// without one.
import type { LocalisedText, Series } from "./contracts";

export interface ShownUnit {
  code: string;
  label: LocalisedText;
  factor: number;
}

/** The units a series may be shown in: its own unit (factor 1) first, then those the release offers. */
export function shownUnits(
  series: Pick<Series, "unit" | "display_units">,
): ShownUnit[] {
  return [
    { code: series.unit.code, label: series.unit.label, factor: 1 },
    ...(series.display_units ?? []),
  ];
}

/** A stored value in the unit `code`, or null when the series does not offer that unit or has no value. */
export function toDisplayUnit(
  series: Pick<Series, "unit" | "display_units">,
  value: number | null,
  code: string,
): number | null {
  const unit = shownUnits(series).find((u) => u.code === code);
  return unit && value !== null && Number.isFinite(value)
    ? value * unit.factor
    : null;
}

/** The stored value back from a value shown in `code` (the inverse of toDisplayUnit). */
export function fromDisplayUnit(
  series: Pick<Series, "unit" | "display_units">,
  shown: number | null,
  code: string,
): number | null {
  const unit = shownUnits(series).find((u) => u.code === code);
  return unit && shown !== null && Number.isFinite(shown)
    ? shown / unit.factor
    : null;
}
