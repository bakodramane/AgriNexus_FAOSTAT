// TopoJSON boundary files (contracts 1.3.0, ADR 0004): decoding as the pipeline encodes them
// (pipeline/src/agrinexus/topology.py), and refusal of malformed topologies. Synthetic shapes only.
import { describe, expect, it } from 'vitest';
import { decodeBoundaryTopology, TopologyError } from '@/core';

type Steps = [number, number][];

// Two unit squares sharing the edge x = 1 (scale 0.01: one unit is 100 steps), and a second part
// for B. Arc 0 is the shared edge (1,0) -> (1,1); B walks it backwards.
function topology(arcs?: Steps[], geometries?: unknown[]): Record<string, unknown> {
  return {
    type: 'Topology',
    transform: { scale: [0.01, 0.01], translate: [0, 0] },
    objects: {
      boundaries: {
        type: 'GeometryCollection',
        geometries: geometries ?? [
          { type: 'Polygon', id: 'A', properties: { geo_id: 'm49:001', treatment: 'value' }, arcs: [[0, 1]] },
          { type: 'MultiPolygon', id: 'B', properties: { geo_id: null, treatment: 'no_data' }, arcs: [[[~0, 2]], [[3]]] },
        ],
      },
    },
    arcs: arcs ?? [
      [
        [100, 0],
        [0, 100],
      ],
      // (1,1) -> (0,1) -> (0,0) -> (1,0)
      [
        [100, 100],
        [-100, 0],
        [0, -100],
        [100, 0],
      ],
      // (1,0) -> (2,0) -> (2,1) -> (1,1)
      [
        [100, 0],
        [100, 0],
        [0, 100],
        [-100, 0],
      ],
      // (66.52,5) -> (66.77,5) -> (66.77,5.5) -> (66.52,5)
      [
        [6652, 500],
        [25, 0],
        [0, 50],
        [-25, -50],
      ],
    ],
  };
}

describe('decodeBoundaryTopology', () => {
  it('rebuilds features with ids, properties, shared edges in both directions, and exact decimals', () => {
    const fc = decodeBoundaryTopology(topology());
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features.map((f) => f.id)).toEqual(['A', 'B']);
    expect(fc.features[0]?.properties).toEqual({ geo_id: 'm49:001', treatment: 'value' });
    expect(fc.features[0]?.geometry.coordinates).toEqual([
      [
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0],
        [1, 0],
      ],
    ]);
    expect(fc.features[1]?.geometry).toEqual({
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [1, 1],
            [1, 0],
            [2, 0],
            [2, 1],
            [1, 1],
          ],
        ],
        [
          [
            [66.52, 5],
            [66.77, 5],
            [66.77, 5.5],
            [66.52, 5],
          ],
        ],
      ],
    });
  });

  it('refuses what it cannot decode safely', () => {
    const bad = (v: unknown) => () => decodeBoundaryTopology(v);
    expect(bad({ type: 'FeatureCollection', features: [] })).toThrow(TopologyError);
    expect(bad({ ...topology(), transform: undefined })).toThrow(/transform missing/);
    expect(bad({ ...topology(), objects: {} })).toThrow(/GeometryCollection/);
    expect(bad(topology(undefined, [{ type: 'Polygon', id: 'X', properties: {}, arcs: [[9]] }]))).toThrow(/arc 9 does not exist/);
    expect(bad(topology(undefined, [{ type: 'Polygon', id: 'X', properties: {}, arcs: [[0, 2]] }]))).toThrow(/do not join/);
    expect(bad(topology(undefined, [{ type: 'Polygon', id: 'X', properties: {}, arcs: [[0]] }]))).toThrow(/not closed/);
    expect(bad(topology(undefined, [{ type: 'Point', id: 'X', properties: {}, arcs: [] }]))).toThrow(/not a Polygon/);
    expect(bad(topology(undefined, [{ type: 'Polygon', properties: {}, arcs: [[0, 1]] }]))).toThrow(/no id/);
    expect(
      bad(
        topology([
          [
            [0.5, 0],
            [1, 1],
          ],
        ]),
      ),
    ).toThrow(/whole number/);
  });
});
