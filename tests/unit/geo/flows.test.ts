import { describe, expect, it } from 'vitest';
import { arcEnds, arcPoints, endBearing, flowLines, flowWidth, type LonLat, splitAtAntimeridian } from '@/geo/flows';

/** The value at `i` (negative counts from the end); fails the test when there is none. */
function at<T>(list: readonly T[], i: number): T {
  const v = list.at(i);
  if (v === undefined) throw new Error(`no item at ${i}`);
  return v;
}

const cairo: LonLat = [31.2, 30.0];
const moscow: LonLat = [37.6, 55.8];

describe('flow direction (one reporter per map)', () => {
  it('an import runs partner → reporter and an export reporter → partner', () => {
    expect(arcEnds(cairo, moscow, 'import')).toEqual([moscow, cairo]);
    expect(arcEnds(cairo, moscow, 'export')).toEqual([cairo, moscow]);
  });

  it('an import and an export of the same pair draw opposite arcs', () => {
    const imp = at(flowLines(cairo, [{ geoId: 'm49:643', lonLat: moscow, value: 5 }], 'import'), 0);
    const exp = at(flowLines(cairo, [{ geoId: 'm49:643', lonLat: moscow, value: 5 }], 'export'), 0);
    const a = imp.parts.flat();
    const b = exp.parts.flat();
    expect(a).toHaveLength(b.length);
    a.forEach((p, i) => {
      const q = at(b, b.length - 1 - i);
      expect(p[0]).toBeCloseTo(q[0], 9);
      expect(p[1]).toBeCloseTo(q[1], 9);
    });
    // The import's arrow points south (into Cairo), the export's north (into Moscow).
    expect(imp.bearing).toBeGreaterThan(90);
    expect(imp.bearing).toBeLessThan(270);
    expect(exp.bearing < 90 || exp.bearing > 270).toBe(true);
    // The tip sits near the destination, short of its dot.
    expect(Math.abs(imp.tip[1] - cairo[1])).toBeLessThan(2);
    expect(Math.abs(exp.tip[1] - moscow[1])).toBeLessThan(2);
  });

  it('keeps FTN’s 25 trimmed points', () => {
    const points = arcPoints(cairo, moscow);
    expect(points).toHaveLength(25);
    expect(at(points, 0)[1]).toBeGreaterThan(cairo[1]);
    expect(at(points, 24)[1]).toBeLessThan(moscow[1]);
  });
});

describe('antimeridian', () => {
  const tokyo: LonLat = [139.7, 35.7];
  const losAngeles: LonLat = [-118.2, 34.1];

  it('cuts an arc across the Pacific at ±180°, at one latitude', () => {
    const parts = splitAtAntimeridian(arcPoints(tokyo, losAngeles));
    expect(parts).toHaveLength(2);
    const west = at(parts, 0);
    const east = at(parts, 1);
    expect(at(west, -1)[0]).toBe(180);
    expect(at(east, 0)[0]).toBe(-180);
    expect(at(west, -1)[1]).toBeCloseTo(at(east, 0)[1], 9);
    for (const part of parts) for (let i = 1; i < part.length; i++) expect(Math.abs(at(part, i)[0] - at(part, i - 1)[0])).toBeLessThan(180);
  });

  it('cuts the other way too', () => {
    const parts = splitAtAntimeridian(arcPoints(losAngeles, tokyo));
    expect(at(at(parts, 0), -1)[0]).toBe(-180);
    expect(at(at(parts, 1), 0)[0]).toBe(180);
  });

  it('leaves a line that does not cross alone, and the bearing unwraps across ±180°', () => {
    expect(splitAtAntimeridian(arcPoints(cairo, moscow))).toHaveLength(1);
    expect(endBearing([[179.5, 0], [-179.5, 0]])).toBeCloseTo(90, 6);
    expect(endBearing([[-179.5, 0], [179.5, 0]])).toBeCloseTo(270, 6);
  });
});

describe('flow lines', () => {
  it('orders partners largest first and scales widths as FTN does', () => {
    const lines = flowLines(cairo, [
      { geoId: 'a', lonLat: [0, 0], value: 1 },
      { geoId: 'b', lonLat: [10, 10], value: 100 },
    ], 'import');
    expect(lines.map((l) => l.geoId)).toEqual(['b', 'a']);
    expect(at(lines, 0).width).toBeCloseTo(4.3, 9);
    expect(at(lines, 1).width).toBeCloseTo(0.9 + 3.4 * 0.1, 9);
    expect(flowWidth(5, 0)).toBeCloseTo(0.9 + 3.4 * Math.sqrt(5), 9);
  });

  it('draws no line for zero values or for a partner at the reporter’s own point', () => {
    const lines = flowLines(cairo, [
      { geoId: 'zero', lonLat: [0, 0], value: 0 },
      { geoId: 'self', lonLat: cairo, value: 7 },
    ], 'export');
    expect(lines).toEqual([]);
  });
});
