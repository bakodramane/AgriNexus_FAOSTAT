// Release boundaries (R-STAT-05, contracts 1.2.0 and 1.3.0). Loaded only when a map is shown: the Geometry
// record from catalogue/geometries.json, then its boundary file, both hash-checked against the manifest.
// A TopoJSON file (ADR 0004) is decoded to the same FeatureCollection a GeoJSON file holds.
// The guards check what the map relies on: every feature is listed in the record's feature mapping
// with the same geography and treatment, a geography is named only by features with values, and
// coordinates are finite numbers in polygon rings.
import { type BoundaryCollection, type BoundaryFeature, decodeBoundaryTopology, type Geometry, TopologyError } from '@/core';
import { expectedFor, type LoadedRelease } from './release';
import { DataError, type Fetcher, fetchJson, joinPath } from './verified';

export const GEOMETRY_CATALOGUE = 'catalogue/geometries.json';

export interface LoadedGeometry {
  record: Geometry;
  collection: BoundaryCollection;
  /** Geographies drawn on the map (those named by at least one feature with values). */
  mapped: ReadonlySet<string>;
}

type Rec = Record<string, unknown>;
const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function fail(why: string): never {
  throw new DataError('invalid', `geometry: ${why}`);
}

export function checkGeometries(v: unknown): Geometry[] {
  if (!Array.isArray(v) || v.length === 0) fail('catalogue is not a non-empty array');
  for (const g of v) {
    if (!isRecord(g) || typeof g.geometry_id !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/.test(g.geometry_id)) {
      fail('record without a valid geometry_id');
    }
    if (g.format !== 'geojson' && g.format !== 'topojson') fail(`format ${String(g.format)} is not supported`);
    if (!Array.isArray(g.feature_mapping) || g.feature_mapping.length === 0) fail('feature mapping missing');
    if (!isRecord(g.attribution) || !isRecord(g.disclaimer)) fail('attribution or disclaimer missing');
  }
  return v as Geometry[];
}

function checkRing(ring: unknown): void {
  if (!Array.isArray(ring) || ring.length < 4) fail('ring with fewer than four positions');
  for (const p of ring) {
    if (!Array.isArray(p) || p.length !== 2 || !p.every((n) => typeof n === 'number' && Number.isFinite(n))) {
      fail('position is not two finite numbers');
    }
  }
}

function checkPolygon(rings: unknown): void {
  if (!Array.isArray(rings) || rings.length === 0) fail('polygon without rings');
  rings.forEach(checkRing);
}

export function checkBoundary(v: unknown, record: Geometry, knownGeoIds: ReadonlySet<string>): LoadedGeometry {
  if (!isRecord(v) || v.type !== 'FeatureCollection' || !Array.isArray(v.features)) fail('not a FeatureCollection');
  const mapping = new Map(record.feature_mapping.map((m) => [m.feature_id, m]));
  const seen = new Set<string>();
  const mapped = new Set<string>();
  for (const f of v.features as unknown[]) {
    if (!isRecord(f) || f.type !== 'Feature' || typeof f.id !== 'string' || !isRecord(f.properties)) {
      fail('feature without id or properties');
    }
    const m = mapping.get(f.id);
    if (!m) fail(`feature ${f.id} is not in the feature mapping`);
    if (seen.has(f.id)) fail(`feature ${f.id} appears twice`);
    seen.add(f.id);
    const props = f.properties;
    if (props.geo_id !== m.geo_id || props.treatment !== m.treatment) fail(`feature ${f.id} differs from its mapping`);
    if (m.treatment === 'value') {
      if (typeof m.geo_id !== 'string' || !knownGeoIds.has(m.geo_id)) fail(`feature ${f.id} names an unknown geography`);
      mapped.add(m.geo_id);
    } else if (m.geo_id !== null) {
      fail(`feature ${f.id} has a geography but no values`);
    }
    const g = f.geometry;
    if (!isRecord(g)) fail(`feature ${f.id} has no geometry`);
    if (g.type === 'Polygon') checkPolygon(g.coordinates);
    else if (g.type === 'MultiPolygon' && Array.isArray(g.coordinates) && g.coordinates.length > 0) {
      g.coordinates.forEach(checkPolygon);
    } else fail(`feature ${f.id} is not a Polygon or MultiPolygon`);
  }
  if (seen.size !== mapping.size) fail('the feature mapping lists features the file lacks');
  return { record, collection: v as unknown as BoundaryCollection, mapped };
}

/** The release's boundaries, or null when the release has none. */
export async function loadGeometry(
  release: LoadedRelease,
  fetcher: Fetcher,
  signal?: AbortSignal,
): Promise<LoadedGeometry | null> {
  if (!release.fileByPath.has(GEOMETRY_CATALOGUE)) return null;
  const get = async (path: string) =>
    (await fetchJson(fetcher, joinPath(release.root, path), expectedFor(release.fileByPath, path), signal)).json;
  // The manifest names the boundary file, so it is fetched alongside its record rather than after it
  // (one round trip less before the first map, R-PERF); the record must then name the same file.
  const listed = release.manifest.files.filter((f) => f.kind === 'geometry').map((f) => f.path);
  if (listed.length !== 1) fail(`the manifest lists ${listed.length} boundary files; this app reads one`);
  const path = listed[0] as string;
  const [catalogue, body] = await Promise.all([get(GEOMETRY_CATALOGUE), get(path)]);
  const record = checkGeometries(catalogue)[0] as Geometry;
  if (path !== `geometry/${record.geometry_id}.json`) fail(`the manifest's boundary file ${path} is not the one the record names`);
  let collection: unknown = body;
  if (record.format === 'topojson') {
    try {
      collection = decodeBoundaryTopology(body);
    } catch (err) {
      if (err instanceof TopologyError) fail(err.message);
      throw err;
    }
  }
  return checkBoundary(collection, record, new Set(release.geoById.keys()));
}

export type { BoundaryFeature };
