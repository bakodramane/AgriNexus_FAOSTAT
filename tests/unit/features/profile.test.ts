// Country profile model (M2-11; R-PROF-01, R-PROF-02). Synthetic values only.
import { describe, expect, it } from 'vitest';
import type { Geography, Observation, ObservationStatus, Series } from '@/core';
import {
  CLIMATE_CARD_IDS,
  climateCardIds,
  coverage,
  cropCandidates,
  defaultTradeItem,
  importValueId,
  KEY_CROPS,
  keyCrops,
  livestockSeries,
  profileCards,
  profileSections,
  regionalAggregates,
  regionalComparisonIds,
  suggestedRegionId,
  tradeCardIds,
  tradeCardIdsWithoutBilateral,
} from '@/features/profile/model';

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

describe('profile trade (M3-10, R-PROF-01)', () => {
  const entry = {
    commodity_id: 'faostat_item:15',
    item_code: '15',
    index: 'index/trade/15.json',
    reporters: 1,
    partitions: 1,
    rows: 1,
    food_balance: { group_code: '2511', items: ['15'], series: { import_dependency: 'derived.import_dependency.fbs.2511' }, note: null },
  };
  it('lists the commodity’s trade cards in order, dropping series the release lacks', () => {
    const has = (id: string) => id !== 'faostat.tcl.15.5910';
    expect(tradeCardIds(entry, has)).toEqual([
      'faostat.tcl.15.5610',
      'faostat.tcl.15.5622',
      'faostat.tcl.15.5922',
      'derived.trade_balance.tcl.15.value',
      'derived.import_dependency.fbs.2511',
    ]);
  });
  it('keeps TCL and FBS cards when the public release omits TM metadata', () => {
    const available = new Set([
      'faostat.tcl.15.5610', 'faostat.tcl.15.5622',
      'derived.trade_balance.tcl.15.value', 'derived.import_dependency.fbs.2511',
    ]);
    expect(tradeCardIdsWithoutBilateral('15', '2511', (id) => available.has(id))).toEqual([
      'faostat.tcl.15.5610', 'faostat.tcl.15.5622',
      'derived.trade_balance.tcl.15.value', 'derived.import_dependency.fbs.2511',
    ]);
  });
  it('shows first the commodity with the largest latest import value, each in its own year', () => {
    const latest = new Map([
      [importValueId('15'), obs('2024', 300)],
      [importValueId('27'), obs('2021', 500)],
      [importValueId('56'), obs('2024', null, 'missing')],
    ]);
    expect(defaultTradeItem(['15', '27', '56'], latest, (i) => i)).toBe('27');
  });
  it('falls back to the first commodity when none has a positive import value, and is null without trade', () => {
    const latest = new Map([[importValueId('15'), obs('2024', 0)]]);
    expect(defaultTradeItem(['56', '15'], latest, (i) => i)).toBe('56');
    expect(defaultTradeItem([], latest, (i) => i)).toBeNull();
  });
});

describe('profile climate (M4-07, R-PROF-01, R-PROF-02)', () => {
  it('lists temperature, separate emissions scopes, water stress, irrigation, and land including experimental MODIS in order', () => {
    expect(CLIMATE_CARD_IDS).toContain('faostat.et.7020.7271');
    expect(CLIMATE_CARD_IDS).toContain('faostat.gt.6996.723113.source-3050');
    expect(CLIMATE_CARD_IDS).toContain('faostat.gt.6518.723113.source-3050');
    expect(CLIMATE_CARD_IDS).toContain('faostat.sdgb.24027-_T.6121');
    expect(CLIMATE_CARD_IDS).toContain('faostat.rl.6690.5110');
    expect(CLIMATE_CARD_IDS).toContain('faostat.lc.6974.5007');
    const present = new Set(['faostat.et.7020.7271', 'faostat.gt.6518.723113.source-3050', 'faostat.lc.6974.5007']);
    expect(climateCardIds((id) => present.has(id))).toEqual([
      'faostat.et.7020.7271',
      'faostat.gt.6518.723113.source-3050',
      'faostat.lc.6974.5007',
    ]);
  });
});

describe('profile regional comparison (M5-04; R-PROF-04, R-DATA-12)', () => {
  const geo = (geo_id: string, en: string, geo_type: Geography['geo_type'], m49: string | null = null, parents: string[] = []): Geography =>
    ({ geo_id, label: { en, fr: en }, geo_type, m49, parent_geo_ids: parents }) as unknown as Geography;

  const geos = [
    geo('m49:854', 'Burkina Faso', 'country', '854'),
    geo('m49:276', 'Germany', 'country', '276'),
    geo('m49:250', 'France', 'country', '250', ['fao:5404']),
    geo('fao:5404', 'Western Europe', 'aggregate'),
    geo('fao:5100', 'Africa', 'aggregate'),
    geo('fao:51000', 'Africa (excluding intra-trade)', 'aggregate'),
    geo('fao:5000', 'World', 'aggregate'),
  ];

  it('lists only published regional and global aggregates, excludes intra-trade variants, and puts World first', () => {
    const aggs = regionalAggregates(geos, 'en', cmp);
    expect(aggs.map((g) => g.geo_id)).toEqual(['fao:5000', 'fao:5100', 'fao:5404']);
  });

  it('suggests published parent_geo_id first, then Africa for UN M49 Africa countries, then World', () => {
    const aggs = regionalAggregates(geos, 'en', cmp);
    expect(suggestedRegionId(geos[2] as Geography, aggs)).toBe('fao:5404');
    expect(suggestedRegionId(geos[0] as Geography, aggs)).toBe('fao:5100');
    expect(suggestedRegionId(geos[1] as Geography, aggs)).toBe('fao:5000');
  });

  it('keeps only regional comparison series present in the release', () => {
    const present = new Set(['faostat.qcl.56.5510', 'faostat.sdgb.24027-_T.6121']);
    expect(regionalComparisonIds((id) => present.has(id))).toEqual([
      'faostat.qcl.56.5510',
      'faostat.sdgb.24027-_T.6121',
    ]);
  });
});
