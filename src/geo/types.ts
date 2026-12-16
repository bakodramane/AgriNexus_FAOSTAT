import type { BoundaryCollection, BoundaryFeature, Camera, MapProjection } from '@/core';
import type { FlowLine, LonLat } from './flows';
import type { ColourScheme, MapFill } from './palette';
import type { CameraSync, MapSide } from './sync';

export interface MapCamera {
  side: MapSide;
  sync: CameraSync;
  view: Camera | null;
  onChange: (camera: Camera) => void;
}

/** What every map renderer receives. Renderers draw; they never decide classes or wording. */
export interface MapViewProps {
  collection: BoundaryCollection;
  /** Fill for each geography with an observation; geographies absent here show as "No data". */
  fills: ReadonlyMap<string, MapFill>;
  /** Colours of the classes, lowest first. */
  colours: readonly string[];
  scheme: ColourScheme;
  selected: string | null;
  onSelect: (geoId: string) => void;
  /** Tooltip text for a feature (its name and value). */
  describe: (feature: BoundaryFeature) => string;
  /** Accessible name of the map. */
  label: string;
  /** Controlled camera for a pane in the split comparison. */
  camera?: MapCamera;
  /**
   * Proportional symbols (P-SH-05): radius in CSS pixels for each geography with a circle. When set,
   * the fills carry only which areas have a value; the circles carry the amount.
   */
  symbols?: ReadonlyMap<string, number> | null;
  /** Bilateral flow lines of one reporter (M3-07), drawn over the areas; null or absent for none. */
  flows?: FlowOverlay | null;
  /** Interactive map projection (M5-10, P-SH-07): 'flat' (default) or 'globe'. Ignored by SVG fallback. */
  projection?: MapProjection;
  /** Called when the reader switches between flat and globe projection on the interactive map. */
  onProjectionChange?: (projection: MapProjection) => void;
}

/** One reporter's flow lines with their label texts, formatted by the caller. */
export interface FlowOverlay {
  reporter: { geoId: string; lonLat: LonLat; name: string };
  lines: readonly (FlowLine & { name: string; valueText: string })[];
  /** The selected partner: its line, dot, and labels are drawn in the selection colour. */
  selected: string | null;
  onPartner: (geoId: string) => void;
  /** Tooltip text of a partner's line and dot. */
  describe: (geoId: string) => string;
}

/** Largest circle radius, in CSS pixels at the map's full width (AgriWorld drew 26). */
export const MAX_SYMBOL_RADIUS = 26;

/** One circle per geography, at the centroid of its largest polygon, largest first (small ones on top). */
export function symbolPoints(anchors: readonly { geoId: string | null; lon: number; lat: number }[], symbols: ReadonlyMap<string, number>) {
  const seen = new Set<string>();
  const out: { geoId: string; lon: number; lat: number; radius: number }[] = [];
  for (const a of anchors) {
    if (!a.geoId || seen.has(a.geoId)) continue;
    const radius = symbols.get(a.geoId);
    if (radius === undefined) continue;
    seen.add(a.geoId);
    out.push({ geoId: a.geoId, lon: a.lon, lat: a.lat, radius });
  }
  return out.sort((x, y) => y.radius - x.radius);
}

/** Interface wording the renderers need, in the reader's language (given by the map chooser). */
export interface MapText {
  /** How to use the map from the keyboard. */
  help: string;
  /** Accessible names of the zoom buttons (interactive map). */
  zoomIn: string;
  zoomOut: string;
  /** Name of the group of buttons that move the interactive map without dragging. */
  move: string;
  moveLeft: string;
  moveUp: string;
  moveDown: string;
  moveRight: string;
}

/** What a renderer receives from the chooser. */
export interface RendererProps extends MapViewProps {
  text: MapText;
}

/** Fill colour of a feature, or null when it shows the no-data or a hatched fill. */
export function featureColour(feature: BoundaryFeature, props: Pick<MapViewProps, 'fills' | 'colours'>): string | null {
  const { geo_id: geoId, treatment } = feature.properties;
  if (treatment !== 'value' || !geoId) return null;
  const fill = props.fills.get(geoId);
  return fill?.kind === 'class' ? (props.colours[fill.index] ?? null) : null;
}

/** True when a feature shows the hatch for a value reported without a number. */
export function isReported(feature: BoundaryFeature, fills: ReadonlyMap<string, MapFill>): boolean {
  const { geo_id: geoId, treatment } = feature.properties;
  return treatment === 'value' && geoId !== null && fills.get(geoId)?.kind === 'reported';
}
