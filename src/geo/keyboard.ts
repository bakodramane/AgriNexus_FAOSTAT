// Keyboard access to map areas (R-UX-06, WCAG 2.1.1). Pure logic shared by both renderers: one point
// per area, arrow keys move to the nearest area in that direction, Page Up / Page Down step through
// every area in reading order (so each one can be reached), and Home / End jump to the first and last.
import { geoArea, geoCentroid } from 'd3-geo';
import type { BoundaryCollection, PolygonCoords } from '@/core';
import { rewindPolygon } from './rewind';

export interface AreaAnchor {
  /** Feature id (unique in the boundary file). */
  id: string;
  geoId: string | null;
  /** Only areas with a value treatment and a geography can be selected. */
  selectable: boolean;
  lon: number;
  lat: number;
}

export type MapKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'PageUp' | 'PageDown' | 'Home' | 'End';

export const MAP_KEYS: readonly MapKey[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];

export function isMapKey(key: string): key is MapKey {
  return (MAP_KEYS as readonly string[]).includes(key);
}

/** Latitude band height for reading order, in degrees. */
const BAND = 15;

function readingOrder(a: AreaAnchor, b: AreaAnchor): number {
  const band = Math.floor((90 - a.lat) / BAND) - Math.floor((90 - b.lat) / BAND);
  if (band !== 0) return band;
  return a.lon - b.lon || a.id.localeCompare(b.id);
}

/**
 * One anchor per feature, at the centroid of its largest polygon (so France sits in Europe, not
 * between Europe and French Guiana), sorted in reading order: north to south in 15° bands, then west
 * to east.
 */
export function areaAnchors(collection: BoundaryCollection): AreaAnchor[] {
  // Spherical areas and centroids of every polygon cost about a second on a slowed phone CPU (R-PERF),
  // so they are worked out once per boundary set, and only when symbols or the keyboard need them.
  let anchors = anchorCache.get(collection);
  if (!anchors) {
    anchors = computeAnchors(collection);
    anchorCache.set(collection, anchors);
  }
  return anchors;
}

const anchorCache = new WeakMap<BoundaryCollection, AreaAnchor[]>();

function computeAnchors(collection: BoundaryCollection): AreaAnchor[] {
  const anchors: AreaAnchor[] = [];
  for (const f of collection.features) {
    const polygons: PolygonCoords[] = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let best: PolygonCoords | null = null;
    let bestArea = -1;
    for (const p of polygons) {
      const rings = rewindPolygon(p);
      const area = geoArea({ type: 'Polygon', coordinates: rings });
      if (area > bestArea) {
        best = rings;
        bestArea = area;
      }
    }
    if (!best) continue;
    const [lon, lat] = geoCentroid({ type: 'Polygon', coordinates: best });
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    const { geo_id: geoId, treatment } = f.properties;
    anchors.push({ id: String(f.id), geoId, selectable: treatment === 'value' && geoId !== null, lon, lat });
  }
  return anchors.sort(readingOrder);
}

/** Where focus starts: the selected area if it is on the map, otherwise the first in reading order. */
export function initialFocus(anchors: readonly AreaAnchor[], selected: string | null): string | null {
  const chosen = selected ? anchors.find((a) => a.geoId === selected) : undefined;
  return (chosen ?? anchors[0])?.id ?? null;
}

/** Longitude difference in [-180, 180), so moving east from Alaska can reach Russia. */
function deltaLon(from: number, to: number): number {
  return ((((to - from + 180) % 360) + 360) % 360) - 180;
}

const DIRECTION: Record<'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown', [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/**
 * The area focus moves to for a key, or the current one when there is nowhere to go. Arrow keys pick
 * the nearest area ahead in that direction, scored by distance plus twice the sideways offset, so the
 * area straight ahead wins over a closer one off to the side.
 */
export function moveFocus(anchors: readonly AreaAnchor[], current: string | null, key: MapKey): string | null {
  if (anchors.length === 0) return null;
  const index = current === null ? -1 : anchors.findIndex((a) => a.id === current);
  const last = anchors.length - 1;
  if (key === 'Home') return anchors[0]?.id ?? null;
  if (key === 'End') return anchors[last]?.id ?? null;
  if (index < 0) return initialFocus(anchors, null);
  if (key === 'PageDown') return anchors[index === last ? 0 : index + 1]?.id ?? null;
  if (key === 'PageUp') return anchors[index === 0 ? last : index - 1]?.id ?? null;

  const from = anchors[index] as AreaAnchor;
  const [ux, uy] = DIRECTION[key];
  let best: AreaAnchor | null = null;
  let bestScore = Infinity;
  for (const to of anchors) {
    if (to.id === from.id) continue;
    const scale = Math.cos((((from.lat + to.lat) / 2) * Math.PI) / 180);
    const dx = deltaLon(from.lon, to.lon) * scale;
    const dy = to.lat - from.lat;
    const ahead = dx * ux + dy * uy;
    if (ahead <= 1e-9) continue;
    const side = Math.abs(dx * uy - dy * ux);
    const score = Math.hypot(dx, dy) + 2 * side;
    if (score < bestScore || (score === bestScore && best !== null && to.id < best.id)) {
      best = to;
      bestScore = score;
    }
  }
  return best?.id ?? from.id;
}
