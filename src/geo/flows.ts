// Bilateral flow lines (R-STAT-02, P-TR-02; M3-07). One reporter's perspective per map: an import runs
// from the partner to the reporter, an export from the reporter to the partner, whatever the partner
// reports. The great-circle arc and its trimmed ends follow Food Trade Navigator src/map.ts at
// bc39137d9772739cc694b82c419ea639b6d44710 (Apache-2.0; NOTICE lists the port): 25 points of
// geoInterpolate from t = 0.035 to 0.965, so an arrowhead stops short of the dot, and a stroke width of
// 0.9 + 3.4 × √(value / largest value). AgriNexus adds the cut at the antimeridian, so an arc across the
// Pacific leaves one edge of the map and comes back at the other instead of crossing the whole world, and
// the arrow bearing that the interactive map needs to turn its arrowheads. Pure: no DOM, no React.
import { geoInterpolate } from 'd3-geo';

export type FlowDirection = 'import' | 'export';
export type LonLat = [number, number];

/** Points of the arc from `from` to `to` (FTN map.ts: 25 points, trimmed at both ends). */
export function arcPoints(from: LonLat, to: LonLat, steps = 25): LonLat[] {
  const curve = geoInterpolate(from, to);
  return Array.from({ length: steps }, (_, i) => curve(0.035 + (i * 0.93) / (steps - 1)) as LonLat);
}

/** The arc's two ends in drawing order: partner → reporter for an import, reporter → partner for an export. */
export function arcEnds(reporter: LonLat, partner: LonLat, direction: FlowDirection): [LonLat, LonLat] {
  return direction === 'import' ? [partner, reporter] : [reporter, partner];
}

/**
 * Cut a line where it crosses the antimeridian (a step of more than 180° of longitude), at the latitude
 * where it meets ±180°, so each part stays within −180° to 180°.
 */
export function splitAtAntimeridian(points: readonly LonLat[]): LonLat[][] {
  const parts: LonLat[][] = [];
  let part: LonLat[] = [];
  for (const point of points) {
    const previous = part.at(-1);
    if (previous && Math.abs(point[0] - previous[0]) > 180) {
      const east = previous[0] > 0; // leaving through +180°
      const nextLon = point[0] + (east ? 360 : -360);
      const edge = east ? 180 : -180;
      const t = (edge - previous[0]) / (nextLon - previous[0]);
      const lat = previous[1] + t * (point[1] - previous[1]);
      part.push([edge, lat]);
      parts.push(part);
      part = [[-edge, lat]];
    }
    part.push(point);
  }
  if (part.length) parts.push(part);
  return parts.filter((p) => p.length > 1);
}

const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360));

/**
 * Bearing, in degrees clockwise from north on a Web Mercator map, of the last step of a line: the
 * direction its arrowhead points. Longitudes are unwrapped across the antimeridian.
 */
export function endBearing(points: readonly LonLat[]): number {
  const a = points.at(-2);
  const b = points.at(-1);
  if (!a || !b) return 0;
  let dLon = b[0] - a[0];
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;
  const dx = (dLon * Math.PI) / 180;
  const dy = mercatorY(b[1]) - mercatorY(a[1]);
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

/** Stroke width in CSS pixels (FTN map.ts): thin for small flows, 4.3 for the largest. */
export function flowWidth(value: number, largest: number): number {
  return 0.9 + 3.4 * Math.sqrt(value / Math.max(1, largest));
}

export interface FlowPartner {
  geoId: string;
  lonLat: LonLat;
  value: number;
}

export interface FlowLine {
  geoId: string;
  value: number;
  /** Line parts, cut at the antimeridian; the arrowhead sits at the end of the last part. */
  parts: LonLat[][];
  /** The arrow tip (the last point) and the direction it points. */
  tip: LonLat;
  bearing: number;
  /** Point halfway along the arc, for a value label. */
  middle: LonLat;
  /** The partner's own point, for its dot and name. */
  partnerPoint: LonLat;
  width: number;
}

/**
 * One line per partner with a positive value, largest first. A partner at the reporter's own point (a
 * self-pair) has no line: it is shown in the table, never as an arc.
 */
export function flowLines(reporter: LonLat, partners: readonly FlowPartner[], direction: FlowDirection): FlowLine[] {
  const drawn = partners.filter((p) => p.value > 0 && (p.lonLat[0] !== reporter[0] || p.lonLat[1] !== reporter[1]));
  const largest = Math.max(0, ...drawn.map((p) => p.value));
  return [...drawn]
    .sort((a, b) => b.value - a.value || a.geoId.localeCompare(b.geoId))
    .map((p) => {
      const [from, to] = arcEnds(reporter, p.lonLat, direction);
      const points = arcPoints(from, to);
      return {
        geoId: p.geoId,
        value: p.value,
        parts: splitAtAntimeridian(points),
        tip: points.at(-1) as LonLat,
        bearing: endBearing(points),
        middle: geoInterpolate(from, to)(0.5) as LonLat,
        partnerPoint: p.lonLat,
        width: flowWidth(p.value, largest),
      };
    });
}
