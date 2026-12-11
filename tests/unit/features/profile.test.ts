// Country profile model (M2-11; R-PROF-01, R-PROF-02). Synthetic values only.
import { describe, expect, it } from 'vitest';
import type { Observation, ObservationStatus, Series } from '@/core';
import { coverage, cropCandidates, KEY_CROPS, keyCrops, livestockSeries, profileCards, profileSections } from '@/features/profile/model';

const obs = (p: string, value: number | null, status: ObservationStatus = 'observed'): Observation =>
  ({ geo_id: 'm49:854', period_id: p, numeric_value: value, raw_value: value === null ? null : String(value), status, flags: [], qualifier: null, dimensions: {} }) as unknown as Observation;
const series = (id: string, theme: string, unit: string, item: string | null, derived = false): Series =>
  ({
    series_id: id,
    label: { en: id, fr: id },
    themes: [{ id: theme, label: { en: theme, fr: theme } }],
    unit: { code: unit, label: { en: unit, fr: unit }, multiplier: 1 },
    item: item === null ? null : { code: item, label: { en: item, fr: item } },
    provenance_class: derived ? 'derived' : 'published',
  }) as unknown as Series;
const cmp = (a: string, b: string) => a.localeCompare(b);

describe('profile cards (R-PROF-02)', () => {
  it('cards with different periods are never merged: one card per series, each with its own period', () => {
    const latest = new Map([
      ['pou', obs('2022-2024', 12.5)],
      ['production', obs('2024', 1100)],
      ['farms', obs('2010', 3)],
    ]);
    const cards = profileCards(['pou', 'production', 'farms'], latest);
    expect(cards.map((c) => [c.seriesId, c.observation?.period_id])).toEqual([
      ['pou', '2022-2024'],
      ['production', '2024'],
      ['farms', '2010'],
    ]);
    expect(new Set(cards.map((c) => c.observation?.period_id)).size).toBe(3);
  });

  it('a series without an observation keeps its card empty, never filled from another series', () => {
    expect(profileCards(['a', 'b'], new Map([['a', obs('2024', 1)]]))[1]).toEqual({ seriesId: 'b', observation: null });
  });
});

describe('key crops (R-PROF-01)', () => {
  const all = [
    series('maize', 'agriculture.production', 't', '56'),
    series('millet', 'agriculture.production', 't', '79'),
    series('cereals', 'agriculture.production', 't', '1717'),
    series('maize-share', 'agriculture.production', '%', '56', true),
    series('maize-per-cap', 'agriculture.production', 'kg/cap', '56', true),
    series('goats', 'agriculture.livestock', 'An', '1016'),
    series('meat', 'agriculture.livestock', 't', '1765'),
    series('meat-per-cap', 'agriculture.livestock', 'kg/cap', '1765', true),
  ];

  it('ranks only published single crops in tonnes: no groups, no derived series', () => {
    expect(cropCandidates(all).map((s) => s.series_id)).toEqual(['maize', 'millet']);
  });

  it('largest latest production first; values without a number, or zero, are not ranked', () => {
    const latest = new Map([
      ['a', obs('2024', 10)],
      ['b', obs('2023', 30)],
      ['c', obs('2024', null, 'missing')],
      ['d', obs('2024', 0)],
      ['e', obs('2024', 30)],
    ]);
    expect(keyCrops(['a', 'b', 'c', 'd', 'e'], latest, (id) => id)).toEqual(['b', 'e', 'a']);
  });

  it('shows at most six', () => {
    const ids = Array.from({ length: 9 }, (_, i) => `c${i}`);
    expect(keyCrops(ids, new Map(ids.map((id, i) => [id, obs('2024', i + 1)])), (id) => id)).toHaveLength(KEY_CROPS);
  });

  it('livestock is listed by name and never ranked, published series only', () => {
    expect(livestockSeries(all, 'en', cmp).map((s) => s.series_id)).toEqual(['goats', 'meat']);
  });

  it('sections keep only series the release has', () => {
    const sections = profileSections(all, (id) => id === 'faostat.fs.210041.6121', 'en', cmp);
    expect(sections.find((s) => s.key === 'foodSecurity')?.seriesIds).toEqual(['faostat.fs.210041.6121']);
    expect(sections.find((s) => s.key === 'diet')?.seriesIds).toEqual([]);
    expect(sections.map((s) => s.key)).toEqual(['production', 'crops', 'livestock', 'land', 'farms', 'foodSecurity', 'diet', 'nutrition']);
  });
});

describe('profile coverage', () => {
  it('counts a number, a value without a number, and no value apart', () => {
    const latest = new Map([
      ['a', obs('2024', 1)],
      ['b', obs('2024', null, 'censored')],
    ]);
    expect(coverage(['a', 'b', 'c'], latest)).toEqual({ withNumber: 1, withoutNumber: 1, none: 1, total: 3 });
  });
});
