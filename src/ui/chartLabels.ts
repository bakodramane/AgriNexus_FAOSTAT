// End-of-line labels and the shared tooltip of the line charts (UX-10). Pure functions: the chart views
// measure and draw, these decide.
import type { Observation } from '@/core';
import { formatObservationValue, type Lang } from '@/i18n';

/** Labels are drawn for one to four series; with five or more the legend names the lines. */
export const MAX_LABELLED_SERIES = 4;

/**
 * The last observed point of a series: the last index holding a number. A series whose last period is
 * missing is labelled there, at its last observed point, never at the axis end and never at an
 * interpolated or extended point. null when the series has no number at all.
 */
export function lastObserved(values: readonly (number | null)[]): { index: number; value: number } | null {
  for (let i = values.length - 1; i >= 0; i -= 1) {
    const v = values[i];
    if (v !== null && v !== undefined && Number.isFinite(v)) return { index: i, value: v };
  }
  return null;
}

export interface LabelRequest {
  id: string;
  /** Left edge and vertical centre where the label would sit beside its point. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlacedLabel extends LabelRequest {
  /** True when the label was moved off its point, so a leader line joins them. */
  nudged: boolean;
}

export interface LabelBounds {
  top: number;
  bottom: number;
}

const overlaps = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }, gap: number): boolean =>
  a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + gap;

/**
 * Collision rule: labels never overlap (a `gap` of free space between any two that share horizontal
 * space). Working from the top, each label stays at its point if it is free, otherwise moves to the
 * nearest free vertical position inside `bounds`, trying a half step at a time. If any label has no
 * free position the whole set is dropped (null) and the legend carries the names.
 */
export function placeLabels(requests: readonly LabelRequest[], bounds: LabelBounds, gap = 2): PlacedLabel[] | null {
  const ordered = [...requests].sort((a, b) => a.y - b.y || a.id.localeCompare(b.id));
  const placed: PlacedLabel[] = [];
  for (const r of ordered) {
    const half = r.height / 2;
    const step = (r.height + gap) / 2;
    const free = (y: number) => y - half >= bounds.top && y + half <= bounds.bottom && placed.every((p) => !overlaps({ ...r, y }, p, gap));
    let found: number | null = null;
    const reach = Math.ceil((bounds.bottom - bounds.top) / step) + 1;
    for (let k = 0; k <= reach && found === null; k += 1) {
      for (const y of k === 0 ? [r.y] : [r.y + k * step, r.y - k * step]) {
        if (free(y)) {
          found = y;
          break;
        }
      }
    }
    if (found === null) return null;
    placed.push({ ...r, y: found, nudged: Math.abs(found - r.y) > 1 });
  }
  const byId = new Map(placed.map((p) => [p.id, p]));
  return requests.map((r) => byId.get(r.id) as PlacedLabel);
}

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export interface TooltipLine {
  name: string;
  colour: string;
  values: readonly (number | null)[];
  /** The value as the table shows it, with unit, flag, and status; absent where the line has no cell text. */
  cells?: readonly string[];
}

export interface TooltipRow {
  name: string;
  colour: string;
  text: string;
}

/**
 * Every series at the hovered period, in legend order. The text is the cell's own (value or censored
 * text, unit, flag, status); a period with nothing reads `noData`, never zero.
 */
export function tooltipRows(lines: readonly TooltipLine[], index: number, formatValue: (value: number | null) => string, noData: string): TooltipRow[] {
  return lines.map((l) => {
    const cell = l.cells?.[index];
    const value = l.values[index] ?? null;
    return { name: l.name, colour: l.colour, text: cell && cell.length > 0 ? cell : value === null ? noData : formatValue(value) };
  });
}

export interface TooltipCellOptions {
  lang: Lang;
  /** '%' where the value carries its own unit sign; otherwise the unit label is added after the value. */
  unitCode: string;
  unitLabel: string;
  digits?: number;
  /** The status word for an observation that is not plain observed data ("estimated"). */
  statusText: (status: Observation['status']) => string;
  noData: string;
}

/**
 * One cell of the tooltip, written as the data table writes it: the value (or its published censored
 * text), the unit, the flags, and the status when it is not plain observed data. A period with no
 * observation reads `noData`, never 0.
 */
export function tooltipCell(o: Observation | undefined, opts: TooltipCellOptions): string {
  if (!o || o.status === 'missing') return opts.noData;
  const parts = [formatObservationValue(o, opts.lang, opts.unitCode, opts.digits === undefined ? {} : { digits: opts.digits })];
  const unitless = opts.unitCode !== '' || !opts.unitLabel;
  const hasNumber = o.numeric_value !== null && o.numeric_value !== undefined && o.status !== 'censored';
  if (!unitless && hasNumber) parts.push(opts.unitLabel);
  if (o.flags.length > 0) parts.push(`[${o.flags.join(', ')}]`);
  if (o.status !== 'observed') parts.push(`(${opts.statusText(o.status)})`);
  return parts.join(' ');
}
