// Keyboard movement between map areas (R-UX-06, WCAG 2.1.1). Synthetic boxes only.
import { describe, expect, it } from 'vitest';
import type { BoundaryCollection } from '@/core';
import { areaAnchors, initialFocus, isMapKey, moveFocus } from '@/geo';

type Ring = [number, number][];
const ring = (x: number, y: number, size = 4): Ring => [
  [x, y],
  [x + size, y],
  [x + size, y + size],
  [x, y + size],
  [x, y],
];

function collection(boxes: ([string, number, number] | [string, number, number, string | null])[]): BoundaryCollection {
  return {
    type: 'FeatureCollection',
    features: boxes.map(([id, x, y, geo = `geo:${id}`]) => ({
      type: 'Feature',
      id,
      properties: { geo_id: geo, treatment: geo ? 'value' : 'no_data' },
      geometry: { type: 'Polygon', coordinates: [ring(x, y)] },
    })),
  } as unknown as BoundaryCollection;
}

// A 3 x 2 grid, 20° apart: row north (lat 40) A B C, row south (lat 0) D E F.
const GRID = collection([
  ['E', 20, 0],
  ['A', 0, 40],
  ['F', 40, 0],
  ['B', 20, 40],
  ['D', 0, 0, null],
  ['C', 40, 40],
]);

describe('areaAnchors', () => {
  it('puts one point per area in reading order: north to south, then west to east', () => {
    const anchors = areaAnchors(GRID);
    expect(anchors.map((a) => a.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    const a = anchors[0];
    expect(a?.lon).toBeCloseTo(2, 0);
    expect(a?.lat).toBeCloseTo(42, 0);
    expect(anchors.find((x) => x.id === 'D')?.selectable).toBe(false);
  });

  it('anchors an area of several parts on its largest part', () => {
    const multi = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'FRA',
          properties: { geo_id: 'm49:250', treatment: 'value' },
          geometry: { type: 'MultiPolygon', coordinates: [[ring(-53, 3, 2)], [ring(-2, 43, 8)]] },
        },
      ],
    } as unknown as BoundaryCollection;
    const [fra] = areaAnchors(multi);
    expect(fra?.lon).toBeCloseTo(2, 0);
    expect(fra?.lat).toBeGreaterThan(40);
  });
});

describe('moveFocus', () => {
  const anchors = areaAnchors(GRID);
  it('moves to the nearest area in the direction of the arrow', () => {
    expect(moveFocus(anchors, 'A', 'ArrowRight')).toBe('B');
    expect(moveFocus(anchors, 'B', 'ArrowRight')).toBe('C');
    expect(moveFocus(anchors, 'B', 'ArrowLeft')).toBe('A');
    expect(moveFocus(anchors, 'B', 'ArrowDown')).toBe('E');
    expect(moveFocus(anchors, 'E', 'ArrowUp')).toBe('B');
  });

  it('stays put when nothing lies that way', () => {
    expect(moveFocus(anchors, 'A', 'ArrowUp')).toBe('A');
    expect(moveFocus(anchors, 'F', 'ArrowDown')).toBe('F');
  });

  it('reaches every area with Page Down, wrapping round, and Page Up goes back', () => {
    const seen: string[] = [];
    let at: string | null = 'A';
    for (let i = 0; i < anchors.length; i += 1) {
      seen.push(at as string);
      at = moveFocus(anchors, at, 'PageDown');
    }
    expect(seen).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(at).toBe('A');
    expect(moveFocus(anchors, 'A', 'PageUp')).toBe('F');
    expect(moveFocus(anchors, 'C', 'Home')).toBe('A');
    expect(moveFocus(anchors, 'C', 'End')).toBe('F');
  });

  it('crosses the antimeridian going east', () => {
    const pacific = areaAnchors(collection([['RUS', 170, 60], ['USA', -175, 60], ['NOR', 10, 60]]));
    expect(moveFocus(pacific, 'RUS', 'ArrowRight')).toBe('USA');
    expect(moveFocus(pacific, 'USA', 'ArrowLeft')).toBe('RUS');
  });

  it('starts from the selected area, or the first one', () => {
    expect(initialFocus(anchors, 'geo:E')).toBe('E');
    expect(initialFocus(anchors, 'geo:none')).toBe('A');
    expect(initialFocus(anchors, null)).toBe('A');
    expect(moveFocus(anchors, null, 'ArrowDown')).toBe('A');
    expect(moveFocus([], null, 'ArrowDown')).toBeNull();
  });

  it('knows its keys', () => {
    expect(isMapKey('PageDown')).toBe(true);
    expect(isMapKey('Enter')).toBe(false);
  });
});
