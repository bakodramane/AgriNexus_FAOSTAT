import type { BoundaryCollection, BoundaryFeature } from '@/core';
import type { ColourScheme, MapFill } from './palette';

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
}

/** Interface wording the renderers need, in the reader's language (given by the map chooser). */
export interface MapText {
  /** How to use the map from the keyboard. */
  help: string;
  /** Accessible names of the zoom buttons (interactive map). */
  zoomIn: string;
  zoomOut: string;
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
