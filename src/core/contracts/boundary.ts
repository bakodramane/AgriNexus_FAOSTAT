// Boundary file of a release (contracts 1.2.0): a GeoJSON FeatureCollection named by a Geometry record;
// from 1.3.0 published as TopoJSON and decoded to this shape (./topology.ts, ADR 0004).
// Each feature carries `id` = feature_id and the treatment from the record's feature_mapping.
import type { GeoId, LocalisedText } from './types.generated';

export type BoundaryTreatment = 'value' | 'no_data' | 'disputed_no_value';

export type Position = [number, number];
export type PolygonCoords = Position[][];

export type BoundaryGeometry =
  | { type: 'Polygon'; coordinates: PolygonCoords }
  | { type: 'MultiPolygon'; coordinates: PolygonCoords[] };

export interface BoundaryFeature {
  type: 'Feature';
  id: string;
  properties: {
    geo_id: GeoId | null;
    treatment: BoundaryTreatment;
    /** Natural Earth name, given for features that show no area (no-data and disputed shapes). */
    name?: LocalisedText | null;
    label_point?: Position;
  };
  geometry: BoundaryGeometry;
}

export interface BoundaryCollection {
  type: 'FeatureCollection';
  features: BoundaryFeature[];
}
