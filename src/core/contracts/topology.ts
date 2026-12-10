// TopoJSON boundary files (contracts 1.3.0, ADR 0004). The pipeline writes a Topology whose one
// object, `boundaries`, is a GeometryCollection of Polygon and MultiPolygon geometries carrying the
// feature id and properties; pipeline/src/agrinexus/topology.py encodes it. This decoder rebuilds
// the GeoJSON FeatureCollection the maps draw. It checks the structure it relies on (arc indices in
// range, whole-number steps, closed rings) and throws TopologyError otherwise; the feature checks
// against the Geometry record happen afterwards, on the decoded collection.
import type { BoundaryCollection, BoundaryFeature, PolygonCoords, Position } from './boundary';

export const TOPOLOGY_OBJECT = 'boundaries';

export class TopologyError extends Error {
  override name = 'TopologyError';
}

type Rec = Record<string, unknown>;
const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function fail(why: string): never {
  throw new TopologyError(why);
}

function finitePair(v: unknown, what: string): [number, number] {
  if (!Array.isArray(v) || v.length !== 2 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) fail(`${what} is not two finite numbers`);
  return v as [number, number];
}

/**
 * Coordinates of a quantised step count. When the scale is 1/k for a whole k (as the pipeline
 * writes it), dividing by k gives the decimal the pipeline started from, without the rounding error
 * of multiplying by 0.01.
 */
function dequantiser(scale: number, translate: number): (q: number) => number {
  const inverse = 1 / scale;
  const k = Math.round(inverse);
  if (k >= 1 && Math.abs(inverse - k) < 1e-9 * k) return (q) => q / k + translate;
  return (q) => q * scale + translate;
}

function decodeArcs(topology: Rec): Position[][] {
  if (!Array.isArray(topology.arcs)) fail('arcs missing');
  const transform = topology.transform;
  if (!isRecord(transform)) fail('transform missing (only quantised topologies are read)');
  const [sx, sy] = finitePair(transform.scale, 'transform.scale');
  const [tx, ty] = finitePair(transform.translate, 'transform.translate');
  if (sx <= 0 || sy <= 0) fail('transform.scale must be positive');
  const fx = dequantiser(sx, tx);
  const fy = dequantiser(sy, ty);
  return topology.arcs.map((arc: unknown, i: number) => {
    if (!Array.isArray(arc) || arc.length < 2) fail(`arc ${i} has fewer than two positions`);
    let x = 0;
    let y = 0;
    return arc.map((step: unknown) => {
      const [dx, dy] = finitePair(step, `a step of arc ${i}`);
      if (!Number.isInteger(dx) || !Number.isInteger(dy)) fail(`arc ${i} has a step that is not a whole number`);
      x += dx;
      y += dy;
      return [fx(x), fy(y)] as Position;
    });
  });
}

function ring(ids: unknown, arcs: Position[][], what: string): Position[] {
  if (!Array.isArray(ids) || ids.length === 0) fail(`${what}: ring without arcs`);
  const out: Position[] = [];
  for (const id of ids) {
    if (!Number.isInteger(id)) fail(`${what}: arc index is not a whole number`);
    const index = id >= 0 ? id : ~id;
    const arc = arcs[index];
    if (!arc) fail(`${what}: arc ${index} does not exist`);
    const points = id >= 0 ? arc : [...arc].reverse();
    if (out.length > 0) {
      const last = out[out.length - 1] as Position;
      const first = points[0] as Position;
      if (last[0] !== first[0] || last[1] !== first[1]) fail(`${what}: arcs do not join`);
    }
    out.push(...(out.length === 0 ? points : points.slice(1)));
  }
  const a = out[0] as Position;
  const b = out[out.length - 1] as Position;
  if (out.length < 4 || a[0] !== b[0] || a[1] !== b[1]) fail(`${what}: ring is not closed`);
  return out;
}

function polygon(rings: unknown, arcs: Position[][], what: string): PolygonCoords {
  if (!Array.isArray(rings) || rings.length === 0) fail(`${what}: polygon without rings`);
  return rings.map((r) => ring(r, arcs, what));
}

/** The FeatureCollection a boundary Topology stands for. */
export function decodeBoundaryTopology(v: unknown): BoundaryCollection {
  if (!isRecord(v) || v.type !== 'Topology') fail('not a Topology');
  const objects = v.objects;
  const object = isRecord(objects) ? objects[TOPOLOGY_OBJECT] : undefined;
  if (!isRecord(object) || object.type !== 'GeometryCollection' || !Array.isArray(object.geometries)) {
    fail(`object "${TOPOLOGY_OBJECT}" is not a GeometryCollection`);
  }
  const arcs = decodeArcs(v);
  const features = object.geometries.map((g: unknown, i: number): BoundaryFeature => {
    if (!isRecord(g) || typeof g.id !== 'string' || !isRecord(g.properties)) fail(`geometry ${i} has no id or properties`);
    const what = `feature ${g.id}`;
    let geometry: BoundaryFeature['geometry'];
    if (g.type === 'Polygon') geometry = { type: 'Polygon', coordinates: polygon(g.arcs, arcs, what) };
    else if (g.type === 'MultiPolygon' && Array.isArray(g.arcs) && g.arcs.length > 0) {
      geometry = { type: 'MultiPolygon', coordinates: g.arcs.map((p) => polygon(p, arcs, what)) };
    } else fail(`${what} is not a Polygon or MultiPolygon`);
    return { type: 'Feature', id: g.id, properties: g.properties as BoundaryFeature['properties'], geometry };
  });
  return { type: 'FeatureCollection', features };
}
