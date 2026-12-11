// Map label layout: country names beside the dots and values beside the arrows (P-TR-15, M3-07).
// Ported from Food Trade Navigator src/labels.ts, with wrapText from src/text.ts, at
// bc39137d9772739cc694b82c419ea639b6d44710 (Apache-2.0; NOTICE lists the port). Changes: formatting, the
// import paths, `labelFont` set to this app's system font stack, and doc comments; the placement arithmetic
// is unchanged and the upstream tests run unchanged (tests/unit/geo/labels.test.ts).
//
// Placement is greedy and priority-ordered in screen space, so a label never covers a higher-priority
// label or a dot; a label that cannot fit is hidden (the partner table and the tooltip still give it).
import { centre } from './viewport';
import type { View } from './viewport';

/** Greedy word wrap; a single word longer than the limit (such as a long URL) keeps its own line. (FTN src/text.ts) */
export function wrapText(text: string, limit: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > limit) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return line ? [...lines, line] : lines;
}

export type LabelKind = 'origin' | 'name' | 'value';

/** Font sizes in on-screen viewBox units at the default label scale. */
export const labelSize: Record<LabelKind, number> = { origin: 12, name: 10.5, value: 9.5 };
export const labelWeight: Record<LabelKind, number> = { origin: 700, name: 600, value: 650 };
/** System fonts only, as the rest of the app (src/app/app.css): no web font is fetched. */
export const labelFont = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif";
/** Line height as a multiple of the font size for wrapped names. */
export const lineHeight = 1.18;
const nameLimit = 18;

export type LabelCandidate = {
  /** Unique id; a dot obstacle with the same id belongs to this label and is not an obstacle for it. */
  id: string;
  kind: LabelKind;
  /** Anchor in map (viewBox) coordinates at zoom 1. */
  point: [number, number];
  lines: string[];
  /** Radius of the label's own dot in map units; it grows with zoom like the dot itself. */
  radius?: number;
  /** Show this label only if the label with this id was placed (an arrow value needs its country name). */
  requires?: string;
};
/** A dot drawn on the map, in map units; its on-screen radius grows with zoom. */
export type Obstacle = { id: string; point: [number, number]; radius: number };
export type Box = { left: number; top: number; right: number; bottom: number };
/** Text position in the label's local units: the first baseline and the text-anchor. */
export type Placement = { dx: number; dy: number; anchor: 'start' | 'middle' | 'end'; lineHeight: number };

/** Split long official names over up to three balanced lines rather than shortening them. */
export function labelLines(text: string, limit = nameLimit) {
  if (text.length <= limit) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  const target = Math.ceil(text.length / Math.min(3, Math.ceil(text.length / limit)));
  return wrapText(words.join(' '), Math.max(limit, target));
}

/** Approximate advance width of text in a sans-serif face, as a multiple of the font size. */
export function textWidth(text: string, size: number) {
  let em = 0;
  for (const character of text) {
    if (/[\s.,;:'’·()|!]/.test(character)) em += 0.28;
    else if (/[iljIft]/.test(character)) em += 0.32;
    else if (/[mwMW]/.test(character)) em += 0.86;
    else if (/[0-9]/.test(character)) em += 0.58;
    else if (character === character.toUpperCase() && character !== character.toLowerCase()) em += 0.68;
    else em += 0.56;
  }
  return em * size;
}

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const inside = (box: Box, bounds: Box) =>
  box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom;

/** Screen position (viewBox units) of a map point under a view, matching viewport.transform. */
export const toScreen = (view: View, [x, y]: [number, number]): [number, number] => [
  centre[0] + view.pan[0] + view.zoom * (x - centre[0]),
  centre[1] + view.pan[1] + view.zoom * (y - centre[1]),
];

const sides: Record<LabelKind, ('right' | 'left' | 'above' | 'below')[]> = {
  origin: ['right', 'left', 'above', 'below'],
  name: ['right', 'left', 'above', 'below'],
  value: ['above', 'below', 'right', 'left'],
};

/**
 * Place labels in priority order (the candidates' order). Each label tries its sides in turn and takes
 * the first one that stays inside `bounds` and clears every placed label and every other dot.
 * `scale` enlarges the labels on small screens; returned offsets are in the label's local units,
 * where one unit is `scale` on-screen viewBox units. `reserved` boxes (on-screen viewBox units),
 * such as the map buttons, stay clear of labels whatever the view.
 */
export function placeLabels(candidates: LabelCandidate[], obstacles: Obstacle[], view: View, bounds: Box, scale = 1, reserved: Box[] = []) {
  const taken: Box[] = [...reserved];
  const placed = new Set<string>();
  const dots = obstacles.map(({ id, point, radius }) => {
    const [x, y] = toScreen(view, point);
    const r = radius * view.zoom;
    return { id, box: { left: x - r, top: y - r, right: x + r, bottom: y + r } };
  });
  const padding = 1.5 * scale;
  return candidates.map((candidate): Placement | null => {
    if (candidate.requires && !placed.has(candidate.requires)) return null;
    const [x, y] = toScreen(view, candidate.point);
    const size = labelSize[candidate.kind] * scale;
    const ascent = 0.74 * size;
    const height = (candidate.lines.length - 1) * lineHeight * size + ascent + 0.24 * size;
    const width = Math.max(...candidate.lines.map((line) => textWidth(line, size)));
    const gap = (candidate.kind === 'value' ? 2.5 : 4) * scale + (candidate.radius ?? 0) * view.zoom;
    for (const side of sides[candidate.kind]) {
      const horizontal = side === 'right' || side === 'left';
      const top = horizontal ? y - height / 2 : side === 'above' ? y - gap - height : y + gap;
      const left = side === 'right' ? x + gap : side === 'left' ? x - gap - width : x - width / 2;
      const box = { left, top, right: left + width, bottom: top + height };
      const padded = { left: left - padding, top: top - padding, right: box.right + padding, bottom: box.bottom + padding };
      if (!inside(box, bounds) || taken.some((other) => overlaps(other, padded))) continue;
      if (dots.some((dot) => dot.id !== candidate.id && overlaps(dot.box, box))) continue;
      taken.push(padded);
      placed.add(candidate.id);
      const dx = side === 'right' ? gap : side === 'left' ? -gap : 0;
      return {
        dx: dx / scale,
        dy: (top - y + ascent) / scale,
        anchor: side === 'right' ? 'start' : side === 'left' ? 'end' : 'middle',
        lineHeight: lineHeight * labelSize[candidate.kind],
      };
    }
    return null;
  });
}
