// Dense-flow, World-level item, rapid filter-change, and cache-bound stress tests (M3-11; R-PERF,
// R-GATE, BUILD_BRIEF 9.1). Synthetic rows only, never real statistics.
import { describe, expect, it } from 'vitest';
import {
  type Geography,
  partnerBreakdown,
  partnersCsv,
  productionForTrade,
  SCHEMA_FAMILY_VERSION,
  type Series,
  topPartners,
  TRADE_SHARD_COLUMNS,
  tradeConcentration,
  type TradeObservation,
} from '@/core';
import { DataClient, type LoadedRelease, tradeItems } from '@/data';
import type { Fetcher } from '@/data/verified';
import { flowLines, type FlowOverlay, type LonLat } from '@/geo';
import { flowLabelLayout } from '@/geo/FlowLabels';
import { linkFor } from '@/features/trade/foodBalance';
import { switchTo, tradeKey } from '@/features/trade/model';
import { flowRows, partnerRows, partnerValues, TOP_CHOICES } from '@/features/trade/partners';

const UNIT_T = { code: 't', label: { en: 'tonnes', fr: 'tonnes' }, multiplier: 1 };
const TM_SOURCE = 'faostat:TM:2025-12-23_000000000000';
const CITATION = 'FAO. 2025. FAOSTAT Detailed trade matrix. Synthetic test fixture.';
const TM_NOTE = 'Includes data that FAO obtained from UNSD (UN Comtrade) and Eurostat.';

function makeGeo(geo_id: string, geo_type: Geography['geo_type'], name: string): Geography {
  return {
    geo_id,
    geo_type,
    label: { en: name, fr: name },
    m49: geo_id.startsWith('m49:') ? geo_id.slice(4) : null,
    iso3: null,
    faostat_code: null,
    valid_from: null,
    valid_to: null,
    disputed: false,
  } as unknown as Geography;
}

function makeTradeRow(
  reporter: string,
  partner: string,
  period: string,
  direction: 'import' | 'export',
  measure: 'quantity' | 'value',
  value: number | null,
): TradeObservation {
  return {
    record_type: 'bilateral',
    reporter_geo_id: reporter,
    partner_geo_id: partner,
    period_id: period,
    commodity_id: 'faostat_item:15',
    direction,
    measure,
    unit: UNIT_T,
    raw_value: value === null ? null : value.toFixed(6),
    numeric_value: value,
    status: value === null ? 'missing' : 'observed',
    qualifier: null,
    flags: ['A'],
    source_release_id: TM_SOURCE,
    original_codes: { reporter_code: '231', partner_code: partner.slice(4), item_code: '15', element_code: '5610' },
  };
}

describe('dense flows: a reporter with every partner (BUILD_BRIEF 9.1, R-PERF)', () => {
  const REPORTER = 'm49:840';
  const IDENTIFIED_COUNT = 206;
  const MISSING_COUNT = 4;
  const HISTORICAL_COUNT = 7;

  const geoById = new Map<string, Geography>();
  geoById.set(REPORTER, makeGeo(REPORTER, 'country', 'United States of America'));
  const rows: TradeObservation[] = [];
  const coords = new Map<string, LonLat>([[REPORTER, [-98.5, 39.8]]]);

  // 206 identified partners with distinct positive values, spread globally (including across ±180°).
  let expectedIdentifiedSum = 0;
  for (let i = 1; i <= IDENTIFIED_COUNT; i += 1) {
    const id = `m49:${String(1000 + i)}`;
    geoById.set(id, makeGeo(id, i % 15 === 0 ? 'territory' : 'country', `Partner ${i}`));
    // Descending weights with a realistic heavy tail so top-3 and HHI are non-trivial.
    const value = Math.round(1_000_000 / Math.pow(i, 1.35)) + 1;
    expectedIdentifiedSum += value;
    rows.push(makeTradeRow(REPORTER, id, '2024', 'export', 'quantity', value));
    const lon = -175 + ((i * 37) % 350);
    const lat = -50 + ((i * 23) % 115);
    coords.set(id, [lon, lat]);
  }
  // 4 identified partners with missing values (must never become zero or draw a line).
  for (let i = 1; i <= MISSING_COUNT; i += 1) {
    const id = `m49:${String(2000 + i)}`;
    geoById.set(id, makeGeo(id, 'country', `Missing Partner ${i}`));
    rows.push(makeTradeRow(REPORTER, id, '2024', 'export', 'quantity', null));
  }
  // 1 self-pair (must be excluded from identified sum, map, and concentration).
  rows.push(makeTradeRow(REPORTER, REPORTER, '2024', 'export', 'quantity', 12_345));
  // 7 historical partners (counted apart, never ranked or drawn).
  for (let i = 1; i <= HISTORICAL_COUNT; i += 1) {
    const id = `fao:${200 + i}`;
    geoById.set(id, makeGeo(id, 'historical', `Former Area ${i}`));
    rows.push(makeTradeRow(REPORTER, id, '2024', 'export', 'quantity', 50 * i));
  }
  // 2 aggregate partners (never summed or ranked).
  geoById.set('fao:5000', makeGeo('fao:5000', 'aggregate', 'World'));
  geoById.set('m49:002', makeGeo('m49:002', 'aggregate', 'Africa'));
  rows.push(makeTradeRow(REPORTER, 'fao:5000', '2024', 'export', 'quantity', 9_999_999));
  rows.push(makeTradeRow(REPORTER, 'm49:002', '2024', 'export', 'quantity', 888_888));

  const TOTAL_ROWS = IDENTIFIED_COUNT + MISSING_COUNT + 1 + HISTORICAL_COUNT + 2;
  const REPORTED_TOTAL = Math.round(expectedIdentifiedSum * 1.02); // ~98.0 % coverage -> concentration shown

  it('caps rendered flows at 5, 10, or 20 while stating exact omitted counts and shares', () => {
    const yearRows = flowRows(rows, 2024, 'export', 'quantity');
    expect(yearRows).toHaveLength(TOTAL_ROWS);
    const values = partnerValues(yearRows, geoById);

    for (const cap of TOP_CHOICES) {
      const ranked = topPartners(REPORTER, values, cap);
      expect(ranked.top).toHaveLength(cap);
      expect(ranked.omittedPartners).toBe(IDENTIFIED_COUNT - cap);
      expect(ranked.identified).toBe(expectedIdentifiedSum);
      const shownSum = ranked.top.reduce((acc, p) => acc + p.value, 0);
      expect(shownSum + ranked.omitted).toBe(expectedIdentifiedSum);
      expect(ranked.omittedShare).toBeCloseTo((100 * ranked.omitted) / expectedIdentifiedSum, 8);
      // Neither the self-pair nor any aggregate/historical/missing partner enters the top-N.
      for (const p of ranked.top) {
        expect(p.partner_geo_id).not.toBe(REPORTER);
        expect(p.partner_geo_id).not.toBe('fao:5000');
        expect(geoById.get(p.partner_geo_id)?.geo_type).toMatch(/^(country|territory)$/);
      }
    }
  });

  it('keeps every partner row in the full table and CSV export without truncation (BUILD_BRIEF 9.1)', () => {
    const yearRows = flowRows(rows, 2024, 'export', 'quantity');
    const all = partnerRows(REPORTER, yearRows, geoById, REPORTED_TOTAL);
    expect(all).toHaveLength(TOTAL_ROWS);
    // First 206 are ranked 1..206; missing identified follow with null rank; then self_pair, historical, excluded.
    expect(all.slice(0, IDENTIFIED_COUNT).map((r) => r.rank)).toEqual(Array.from({ length: IDENTIFIED_COUNT }, (_, i) => i + 1));
    expect(all.filter((r) => r.role === 'self_pair')).toHaveLength(1);
    expect(all.filter((r) => r.role === 'historical')).toHaveLength(HISTORICAL_COUNT);
    expect(all.filter((r) => r.role === 'excluded')).toHaveLength(2);

    const csv = partnersCsv(
      all.map((r) => ({ ...r, partner: geoById.get(r.observation.partner_geo_id) ?? null })),
      {
        reporter: geoById.get(REPORTER) as Geography,
        itemLabel: 'Wheat',
        reportedTotal: REPORTED_TOTAL,
        citations: new Map([[TM_SOURCE, CITATION]]),
        note: TM_NOTE,
      },
      'en',
    );
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
    expect(lines).toHaveLength(1 + TOTAL_ROWS);
    for (const line of lines.slice(1)) {
      expect(line).toContain(CITATION);
      expect(line).toContain(TM_NOTE);
    }
  });

  it('computes exact coverage, unallocated, HHI, and top-3 share over 206 identified partners', () => {
    const values = partnerValues(flowRows(rows, 2024, 'export', 'quantity'), geoById);
    const b = partnerBreakdown(REPORTER, values, REPORTED_TOTAL);
    expect(b.identifiedPartners).toBe(IDENTIFIED_COUNT);
    expect(b.identified).toBe(expectedIdentifiedSum);
    expect(b.selfPair).toBe(12_345);
    expect(b.historical).toBe(50 * ((HISTORICAL_COUNT * (HISTORICAL_COUNT + 1)) / 2));
    expect(b.missingPartners).toBe(MISSING_COUNT);
    expect(b.excludedPartners).toBe(2);
    expect(b.unallocated).toBe(REPORTED_TOTAL - expectedIdentifiedSum);

    const c = tradeConcentration(REPORTER, values, REPORTED_TOTAL);
    expect(c.withheld).toBeNull();
    expect(c.selfPairsExcluded).toBe(1);
    expect(c.hhi).not.toBeNull();
    expect(c.hhi as number).toBeGreaterThan(0);
    expect(c.hhi as number).toBeLessThanOrEqual(1);
    expect(c.topThree).not.toBeNull();
    expect(c.topThree as number).toBeGreaterThan(0);
    expect(c.topThree as number).toBeLessThanOrEqual(100);
  });

  it('computes flow arcs and collision-free labels cleanly for the maximum top-20 cap', () => {
    const values = partnerValues(flowRows(rows, 2024, 'export', 'quantity'), geoById);
    const ranked = topPartners(REPORTER, values, 20);
    const origin = coords.get(REPORTER) as LonLat;
    const lines = flowLines(
      origin,
      ranked.top.map((p) => ({ geoId: p.partner_geo_id, lonLat: coords.get(p.partner_geo_id) as LonLat, value: p.value })),
      'export',
    );
    expect(lines).toHaveLength(20);
    for (const line of lines) {
      expect(line.parts.length).toBeGreaterThanOrEqual(1);
      expect(Number.isFinite(line.bearing)).toBe(true);
      expect(line.width).toBeGreaterThanOrEqual(0.9);
      expect(line.width).toBeLessThanOrEqual(4.3 + 1e-9);
      for (const part of line.parts) {
        for (const [lon, lat] of part) {
          expect(lon).toBeGreaterThanOrEqual(-180);
          expect(lon).toBeLessThanOrEqual(180);
          expect(lat).toBeGreaterThanOrEqual(-90);
          expect(lat).toBeLessThanOrEqual(90);
        }
      }
    }

    const overlay: FlowOverlay = {
      reporter: { geoId: REPORTER, lonLat: origin, name: 'United States of America' },
      lines: lines.map((l) => ({ ...l, name: geoById.get(l.geoId)?.label.en ?? l.geoId, valueText: `${l.value} t` })),
      selected: lines[0]?.geoId ?? null,
      onPartner: () => undefined,
      describe: () => '',
    };
    const project = ([lon, lat]: LonLat): [number, number] => [((lon + 180) / 360) * 960, ((90 - lat) / 180) * 470];
    const layout = flowLabelLayout(overlay, project, { left: 2, top: 2, right: 958, bottom: 468 });
    // Origin + up to 20 partner names + up to 20 value labels = 41 candidates.
    expect(layout).toHaveLength(41);
    const placed = layout.filter((x) => x.placement !== null);
    expect(placed.length).toBeGreaterThan(0);
    // The reporter's origin label is highest priority and always placed on an unobstructed map.
    expect(layout[0]?.candidate.kind).toBe('origin');
    expect(layout[0]?.placement).not.toBeNull();
  });
});

describe('World-level items and aggregate geographies (OV-17, R-STAT-02)', () => {
  const tclSeries = (item: string, element: string, unit: string): Series =>
    ({
      series_id: `faostat.tcl.${item}.${element}`,
      provenance_class: 'faostat',
      domain: 'TCL',
      item: { code: item, label: { en: `Item ${item}`, fr: `Produit ${item}` } },
      element: { code: element, label: { en: element, fr: element } },
      unit: { code: unit },
    }) as unknown as Series;

  const AGG_OPTIONS = [
    tclSeries('1882', '5622', '1000 USD'),
    tclSeries('1882', '5922', '1000 USD'),
    tclSeries('1944', '5610', 't'),
    tclSeries('1944', '5622', '1000 USD'),
    tclSeries('1944', '5910', 't'),
    tclSeries('1944', '5922', '1000 USD'),
  ];

  const TRADE_MANIFEST = [
    {
      commodity_id: 'faostat_item:15',
      item_code: '15',
      index: 'index/trade/15.json',
      reporters: 180,
      partitions: 350,
      rows: 120_000,
      food_balance: { group_code: '2511', items: ['15'], series: {}, note: null },
      production: { relation: 'same' as const, items: ['15'], note: null },
    },
  ];

  it('keeps multi-product aggregate items (1882, 1944) separate from derived balances, unit values, bilateral flows, FBS, and crop threads', () => {
    const agImp = tradeKey(AGG_OPTIONS[0] as Series);
    expect(agImp).toEqual({ item: '1882', flow: 'import', measure: 'value' });
    // Agricultural Products (1882) has value totals only: no quantity, balance, or unit value.
    expect(switchTo(AGG_OPTIONS, agImp as NonNullable<typeof agImp>, { flow: 'export' })?.series_id).toBe('faostat.tcl.1882.5922');
    expect(switchTo(AGG_OPTIONS, agImp as NonNullable<typeof agImp>, { measure: 'quantity' })).toBeNull();
    expect(switchTo(AGG_OPTIONS, agImp as NonNullable<typeof agImp>, { flow: 'balance' })).toBeNull();
    expect(switchTo(AGG_OPTIONS, agImp as NonNullable<typeof agImp>, { measure: 'unit_value' })).toBeNull();

    // Cereals (1944) has quantity and value totals, never a derived balance or unit value across mixed products.
    const cerImp = tradeKey(AGG_OPTIONS[2] as Series) as NonNullable<ReturnType<typeof tradeKey>>;
    expect(switchTo(AGG_OPTIONS, cerImp, { flow: 'export' })?.series_id).toBe('faostat.tcl.1944.5910');
    expect(switchTo(AGG_OPTIONS, cerImp, { measure: 'value' })?.series_id).toBe('faostat.tcl.1944.5622');
    expect(switchTo(AGG_OPTIONS, cerImp, { flow: 'balance' })).toBeNull();
    expect(switchTo(AGG_OPTIONS, cerImp, { measure: 'unit_value' })).toBeNull();

    const fakeRelease = { manifest: { trade: TRADE_MANIFEST } } as unknown as LoadedRelease;
    expect(tradeItems(fakeRelease).has('1882')).toBe(false);
    expect(tradeItems(fakeRelease).has('1944')).toBe(false);
    expect(linkFor(TRADE_MANIFEST, '1882', 'faostat.tcl.1882.5622')).toBeNull();
    expect(linkFor(TRADE_MANIFEST, '1944', 'faostat.tcl.1944.5610')).toBeNull();
    expect(productionForTrade(TRADE_MANIFEST, '1882')).toBeNull();
    expect(productionForTrade(TRADE_MANIFEST, '1944')).toBeNull();
  });
});

describe('rapid filter changes and bounded trade shard cache (R-PERF, R-REL-03)', () => {
  const enc = new TextEncoder();
  async function sha(text: string): Promise<string> {
    const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
    return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
  }

  async function multiReporterClient(reporterCount: number) {
    const releaseId = 'trade-stress-1';
    const files = new Map<string, string>();
    const indexFiles = [];
    for (let i = 1; i <= reporterCount; i += 1) {
      const reporter = `m49:${String(100 + i)}`;
      const path = `trade/15/m49-${100 + i}/2020-2029.json`;
      const shardText = JSON.stringify({
        schema_family_version: SCHEMA_FAMILY_VERSION,
        shard_id: `faostat_item:15@${reporter}@2020-2029`,
        release_id: releaseId,
        synthetic: true,
        record_type: 'bilateral',
        commodity_id: 'faostat_item:15',
        item_code: '15',
        reporter_geo_id: reporter,
        reporter_code: String(i),
        source_release_id: TM_SOURCE,
        period_start: '2020-01-01',
        period_end: '2029-12-31',
        units: { t: UNIT_T },
        columns: [...TRADE_SHARD_COLUMNS],
        rows: [['m49:818', '59', '2024', '5610', 'import', 'quantity', 't', `${i}.000000`, i, 'observed', null, null, ['A']]],
      });
      files.set(`/data/${releaseId}/${path}`, shardText);
      indexFiles.push({
        path,
        reporter_geo_id: reporter,
        period_start: '2020-01-01',
        period_end: '2029-12-31',
        rows: 1,
        sha256: await sha(shardText),
        bytes: enc.encode(shardText).length,
      });
    }
    const indexText = JSON.stringify({
      schema_family_version: SCHEMA_FAMILY_VERSION,
      release_id: releaseId,
      synthetic: true,
      commodity_id: 'faostat_item:15',
      item_code: '15',
      source_release_id: TM_SOURCE,
      files: indexFiles,
    });
    files.set(`/data/${releaseId}/index/trade/15.json`, indexText);

    const requests: string[] = [];
    const fetcher: Fetcher = async (url) => {
      requests.push(url);
      const body = files.get(url);
      return body === undefined ? new Response('', { status: 404 }) : new Response(body);
    };
    const release = {
      base: '/data/',
      root: `/data/${releaseId}/`,
      pointer: { schema_family_version: SCHEMA_FAMILY_VERSION, release_id: releaseId, synthetic: true },
      manifest: {
        trade: [{ commodity_id: 'faostat_item:15', item_code: '15', index: 'index/trade/15.json', reporters: reporterCount, partitions: reporterCount, rows: reporterCount }],
      },
      sourceById: new Map([[TM_SOURCE, {}]]),
      fileByPath: new Map([['index/trade/15.json', { sha256: await sha(indexText), bytes: enc.encode(indexText).length }]]),
    } as unknown as LoadedRelease;
    const client = new DataClient('/data/', { fetcher });
    (client as unknown as { state: unknown }).state = { status: 'ready', release, error: null };
    return { client, requests };
  }

  it('evicts old trade shards beyond the 16-shard LRU bound and handles rapid aborts cleanly', async () => {
    const { client, requests } = await multiReporterClient(24);

    // Load 24 distinct reporters sequentially (exceeds MAX_TRADE_SHARDS = 16).
    for (let i = 1; i <= 24; i += 1) {
      const res = await client.trade('15', `m49:${100 + i}`, 2024);
      expect(res.rows[0]?.numeric_value).toBe(i);
    }
    // Index read only once across all 24 reporters.
    expect(requests.filter((u) => u.endsWith('index/trade/15.json'))).toHaveLength(1);
    const beforeRecheck = requests.length;

    // Reporters 9..24 (the 16 most recent) are still cached: zero new requests.
    for (let i = 9; i <= 24; i += 1) {
      await client.trade('15', `m49:${100 + i}`, 2024);
    }
    expect(requests.length).toBe(beforeRecheck);

    // Reporter 1 was evicted by the 16-shard cap: requesting it triggers a fresh fetch.
    await client.trade('15', 'm49:101', 2024);
    expect(requests.length).toBe(beforeRecheck + 1);

    // World (fao:5000) is an aggregate with no bilateral trade files: returns empty cleanly without error.
    const world = await client.trade('15', 'fao:5000', 2024);
    expect(world.files).toEqual([]);
    expect(world.rows).toEqual([]);

    // Rapid filter changes with aborts reject aborted callers and never break the latest request.
    const controllers = Array.from({ length: 10 }, () => new AbortController());
    const rapid = controllers.map((c, idx) => client.trade('15', `m49:${101 + idx}`, 2024, c.signal));
    for (let i = 0; i < 9; i += 1) controllers[i]?.abort();
    const settled = await Promise.allSettled(rapid);
    expect(settled[9]?.status).toBe('fulfilled');
    for (let i = 0; i < 9; i += 1) {
      expect(settled[i]?.status).toBe('rejected');
    }
  });
});
