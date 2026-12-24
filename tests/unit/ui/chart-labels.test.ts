import { describe, expect, it } from 'vitest';
import type { Observation } from '@/core';
import { contrastRatio, lastObserved, MAX_LABELLED_SERIES, placeLabels, tooltipCell, tooltipRows } from '@/ui/chartLabels';
import { COMPARE_COLOURS } from '@/ui/compare';

describe('lastObserved (UX-10)', () => {
  it('is the last period holding a number', () => {
    expect(lastObserved([1, 2, 3])).toEqual({ index: 2, value: 3 });
    expect(lastObserved([1, 4, null, null])).toEqual({ index: 1, value: 4 });
  });
  it('treats zero as an observation and a missing period as none', () => {
    expect(lastObserved([3, 0])).toEqual({ index: 1, value: 0 });
    expect(lastObserved([null, null])).toBeNull();
    expect(lastObserved([])).toBeNull();
  });
});

const box = (id: string, y: number, x = 100) => ({ id, x, y, width: 80, height: 16 });
const bounds = { top: 8, bottom: 200 };

describe('placeLabels collision rule (UX-10)', () => {
  it('leaves labels that do not collide at their points, with no leader line', () => {
    const placed = placeLabels([box('a', 30), box('b', 90), box('c', 150)], bounds);
    expect(placed?.map((p) => p.y)).toEqual([30, 90, 150]);
    expect(placed?.some((p) => p.nudged)).toBe(false);
  });
  it('nudges colliding labels apart so no two overlap', () => {
    const placed = placeLabels([box('a', 100), box('b', 104), box('c', 108), box('d', 110)], bounds);
    expect(placed).not.toBeNull();
    const ys = (placed ?? []).map((p) => p.y).sort((m, n) => m - n);
    for (let i = 1; i < ys.length; i += 1) expect((ys[i] as number) - (ys[i - 1] as number)).toBeGreaterThanOrEqual(16);
    expect(placed?.some((p) => p.nudged)).toBe(true);
  });
  it('keeps every label inside the bounds', () => {
    const placed = placeLabels([box('a', 4), box('b', 10), box('c', 205)], bounds);
    for (const p of placed ?? []) {
      expect(p.y - 8).toBeGreaterThanOrEqual(bounds.top);
      expect(p.y + 8).toBeLessThanOrEqual(bounds.bottom);
    }
  });
  it('drops all the labels when they cannot be placed', () => {
    expect(placeLabels([box('a', 20), box('b', 21), box('c', 22), box('d', 23)], { top: 8, bottom: 50 })).toBeNull();
  });
  it('lets labels at different horizontal positions share a height', () => {
    const placed = placeLabels([box('a', 100, 10), box('b', 100, 300)], bounds);
    expect(placed?.map((p) => p.y)).toEqual([100, 100]);
    expect(placed?.some((p) => p.nudged)).toBe(false);
  });
  it('returns the labels in the order they were asked for', () => {
    expect(placeLabels([box('z', 150), box('a', 20)], bounds)?.map((p) => p.id)).toEqual(['z', 'a']);
  });
});

describe('label legibility and count (UX-10)', () => {
  it('labels at most four series', () => {
    expect(MAX_LABELLED_SERIES).toBe(4);
  });
  it('label text (--fg ink) meets 4.5:1 on the chart surface in both themes', () => {
    expect(contrastRatio('#1b1f1d', '#fbfbf8')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#ecefea', '#141816')).toBeGreaterThanOrEqual(4.5);
  });
  it('every series swatch keeps 3:1 against its surface (the D-147 palette is unchanged)', () => {
    for (const c of COMPARE_COLOURS.light) expect(contrastRatio(c, '#fbfbf8')).toBeGreaterThanOrEqual(3);
    for (const c of COMPARE_COLOURS.dark) expect(contrastRatio(c, '#141816')).toBeGreaterThanOrEqual(3);
  });
});

describe('tooltipRows (UX-10)', () => {
  const lines = [
    { name: 'Burkina Faso', colour: '#1f6fd0', values: [10, null, 12], cells: ['10 t', 'No data', '12 t [E] (estimated)'] },
    { name: 'Mali', colour: '#c9531a', values: [null, null, null], cells: ['<2.5 %', '<2.5 %', 'No data'] },
    { name: 'Niger', colour: '#00826a', values: [1, 2, null] },
  ];
  const fmt = (v: number | null) => (v === null ? 'no number' : String(v));
  it('lists every series in legend order at the hovered period', () => {
    expect(tooltipRows(lines, 0, fmt, 'No data').map((r) => r.name)).toEqual(['Burkina Faso', 'Mali', 'Niger']);
  });
  it('shows a missing value as No data, never as 0', () => {
    const rows = tooltipRows(lines, 1, fmt, 'No data');
    expect(rows[0]?.text).toBe('No data');
    expect(rows[2]?.text).toBe('2');
    expect(tooltipRows(lines, 2, fmt, 'Pas de données')[2]?.text).toBe('Pas de données');
    expect(tooltipRows(lines, 2, fmt, 'No data').every((r) => r.text !== '0')).toBe(true);
  });
  it('keeps a censored value as published, with its flag and status', () => {
    expect(tooltipRows(lines, 0, fmt, 'No data')[1]?.text).toBe('<2.5 %');
    expect(tooltipRows(lines, 2, fmt, 'No data')[0]?.text).toBe('12 t [E] (estimated)');
  });
});

describe('tooltipCell on real observations (UX-10)', () => {
  const base = {
    series_id: 's',
    geo_id: 'g',
    period_id: 'p',
    dimensions: {},
    source_release_id: 'r',
    lower_bound: null,
    upper_bound: null,
    uncertainty: null,
    flags: [] as string[],
    raw_value: '10',
    numeric_value: 10,
    status: 'observed',
  } as unknown as Observation;
  const opts = { lang: 'en', unitCode: '', unitLabel: 'tonnes', digits: 1, statusText: (s: string) => s, noData: 'No data' } as const;
  it('shows a number with its unit, flags, and status', () => {
    expect(tooltipCell(base, opts)).toBe('10 tonnes');
    expect(tooltipCell({ ...base, flags: ['E'], status: 'estimated' }, opts)).toBe('10 tonnes [E] (estimated)');
  });
  it('shows a period with no observation, or a missing one, as No data, never 0', () => {
    expect(tooltipCell(undefined, opts)).toBe('No data');
    expect(tooltipCell({ ...base, numeric_value: null, raw_value: '', status: 'missing' }, opts)).toBe('No data');
    expect(tooltipCell(undefined, { ...opts, lang: 'fr', noData: 'Pas de données' })).toBe('Pas de données');
  });
  it('keeps a censored value as published, with no unit added to a bound', () => {
    const censored = { ...base, raw_value: '<2.5', numeric_value: null, status: 'censored', qualifier: { comparator: '<', bound: 2.5 } } as unknown as Observation;
    expect(tooltipCell(censored, { ...opts, unitCode: '%', unitLabel: 'per cent' })).toBe('<2.5% (censored)');
    expect(tooltipCell(censored, opts)).toBe('<2.5 (censored)');
  });
});
