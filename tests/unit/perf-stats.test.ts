// Helpers of the performance profiles (scripts/perf.mjs, R-PERF): percentiles, request classes, and
// the budget verdicts of BUILD_BRIEF 9.1.
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain JavaScript module without type declarations
import { BUDGETS, bytesByClass, classify, percentile, PROFILES, shellAssetsOf, verdicts } from '../../scripts/perf/stats.mjs';

describe('perf stats', () => {
  it('takes nearest-rank percentiles', () => {
    expect(percentile([], 50)).toBeNull();
    expect(percentile([5], 95)).toBe(5);
    expect(percentile([4, 1, 3, 2], 50)).toBe(2);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95)).toBe(10);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9);
  });

  it('sorts requests into shell, lazy code, data, and geometry', () => {
    const html = '<script type="module" crossorigin src="/assets/index-a.js"></script><link rel="modulepreload" href="/assets/rt-b.js"><link rel="stylesheet" href="/assets/index-c.css">';
    const shell = shellAssetsOf(html);
    expect([...shell]).toEqual(['/assets/index-a.js', '/assets/rt-b.js', '/assets/index-c.css']);
    expect(classify('/', shell)).toBe('shell');
    expect(classify('/assets/index-a.js', shell)).toBe('shell');
    expect(classify('/assets/MapLibreMap-x.js', shell)).toBe('code');
    expect(classify('/data/r/geometry/ne.json', shell)).toBe('geometry');
    expect(classify('/data/r/shards/s/2020-2029.json', shell)).toBe('data');
    expect(classify('/favicon.ico', shell)).toBe('other');
    expect(
      bytesByClass(
        [
          { path: '/', bytes: 10 },
          { path: '/data/current.json', bytes: 5 },
          { path: '/data/r/geometry/g.json', bytes: 7 },
        ],
        shell,
      ),
    ).toEqual({ shell: 10, code: 0, data: 5, geometry: 7, other: 0 });
  });

  it('judges the budgets, and leaves unmeasured ones open', () => {
    const v = verdicts({ shellBytes: BUDGETS.shellBytes, firstMapBytes: BUDGETS.firstMapBytes + 1, usableP95Ms: null, filterP95Ms: BUDGETS.filterMs });
    expect(v.map((x: { pass: boolean | null }) => x.pass)).toEqual([true, false, null, false]);
  });

  it('documents the mid-tier profile it throttles to', () => {
    expect(PROFILES['mid-tier']).toMatchObject({ latencyMs: 150, downloadKbps: 1638.4, cpuSlowdown: 4 });
  });
});
