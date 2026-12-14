// Unit tests for the release-pinned Example Gallery core (M5-07; R-FAO-02, R-BRAND-06, R-UX-04,
// R-STAT-01 to R-STAT-04, D-117, D-123, D-129). Self-contained (no filesystem dependency in web CI).
import { describe, expect, it } from 'vitest';
import {
  checkScatterPeriodPair,
  type DerivedIndicator,
  type DomainInventory,
  evaluateGalleryExample,
  examplesForSeries,
  GALLERY_EXAMPLES,
  type GalleryContext,
  type GalleryExampleSpec,
  type Geography,
  parseHash,
  type Period,
  pickGalleryGeography,
  pickGalleryTradeReporter,
  type Series,
  serialiseHash,
  type SourceRelease,
  validateAgainstCatalogue,
} from '@/core';

function makeSeries(
  series_id: string,
  domain: string | null,
  itemCode: string,
  elementCode: string,
  opts: Partial<Series> = {},
): Series {
  return {
    series_id,
    provenance_class: 'faostat',
    source_id: 'faostat',
    domain,
    item: { code: itemCode, label: { en: itemCode, fr: itemCode }, taxonomy: 'faostat_item' },
    element: { code: elementCode, label: { en: elementCode, fr: elementCode } },
    label: { en: series_id, fr: series_id },
    definition: { en: 'Synthetic test definition.', fr: 'Définition synthétique.' },
    unit: { code: 't', label: { en: 'tonnes', fr: 'tonnes' }, multiplier: 1 },
    denominator: null,
    period_frequency: 'annual',
    dimensions: [],
    allowed_geo_types: ['country', 'aggregate'],
    aggregation_rule: 'publisher_aggregates_only',
    map_eligible: true,
    rank_eligible: true,
    comparable_series_ids: [],
    uncertainty_type: null,
    baseline: null,
    derived_method_id: null,
    display_precision: 1,
    licence_id: 'L-14',
    permission_status: 'cleared',
    citation: 'Synthetic test fixture.',
    status: 'stable',
    ...opts,
  };
}

function makeGalleryContext(): GalleryContext {
  const seriesList: Series[] = [
    makeSeries('faostat.qcl.56.5510', 'QCL', '56', '5510'),
    makeSeries('faostat.qcl.56.5312', 'QCL', '56', '5312'),
    makeSeries('faostat.qcl.56.5412', 'QCL', '56', '5412'),
    makeSeries('faostat.qcl.15.5510', 'QCL', '15', '5510'),
    makeSeries('derived.share_of_world.qcl.56.5510', 'QCL', '56', '5510', {
      provenance_class: 'derived',
      derived_method_id: 'share_of_world',
    }),
    makeSeries('faostat.fs.210041.6121', 'FS', '210041', '6121', { period_frequency: 'multi_year' }),
    makeSeries('faostat.fs.210401.6121', 'FS', '210401', '6121', {
      period_frequency: 'multi_year',
      uncertainty_type: 'confidence_interval',
    }),
    makeSeries('faostat.cahd.70040.6226', 'CAHD', '70040', '6226'),
    makeSeries('faostat.cahd.7005.6121', 'CAHD', '7005', '6121'),
    makeSeries('faostat.tcl.15.5610', 'TCL', '15', '5610'),
    makeSeries('faostat.tcl.15.5622', 'TCL', '15', '5622'),
    makeSeries('derived.trade_balance.tcl.15.quantity', 'TCL', '15', '5610', {
      provenance_class: 'derived',
      derived_method_id: 'trade_balance',
    }),
    makeSeries('derived.import_dependency.fbs.2511', 'FBS', '2511', '5611', {
      provenance_class: 'derived',
      derived_method_id: 'fbs_import_dependency',
    }),
    makeSeries('faostat.rl.6690.5110', 'RL', '6690', '5110'),
    makeSeries('faostat.sdgb.24027-_T.6121', 'SDGB', '24027-_T', '6121'),
    makeSeries('faostat.gt.6996.723113.source-3050', 'GT', '6996', '723113', {
      dimensions: [{ name: 'source', values: ['3050'] }],
      emissions_scope: 'farm_gate',
      gwp_basis: 'AR5',
    }),
    makeSeries('faostat.gt.6518.723113.source-3050', 'GT', '6518', '723113', {
      dimensions: [{ name: 'source', values: ['3050'] }],
      emissions_scope: 'agrifood_systems',
      gwp_basis: 'AR5',
    }),
    makeSeries('faostat.lc.6974.5007', 'LC', '6974', '5007', {
      rank_eligible: false,
      status: 'experimental',
    }),
    makeSeries('faostat.et.7020.7271', 'ET', '7020', '7271', {
      baseline: { id: '1951_1980', period: '1951-1980', provider: 'NASA GISS GISTEMP' },
    }),
  ];

  const derivedList: DerivedIndicator[] = [
    {
      method_id: 'share_of_world',
      method_version: '1.0',
      output_series_id: 'derived.share_of_world.qcl.56.5510',
      label: { en: 'Share of world', fr: 'Part mondiale' },
      formula: 'country / world * 100',
      inputs: [{ role: 'production', series_id: 'faostat.qcl.56.5510', source_release_id: 'faostat:QCL:2025' }],
      unit_conversions: [],
      validity_checks: ['positive_denominator'],
      denominator: null,
      assumptions: [],
      status: 'stable',
    },
    {
      method_id: 'trade_balance',
      method_version: '1.0',
      output_series_id: 'derived.trade_balance.tcl.15.quantity',
      label: { en: 'Trade balance', fr: 'Solde commercial' },
      formula: 'exports - imports',
      inputs: [{ role: 'imports', series_id: 'faostat.tcl.15.5610', source_release_id: 'faostat:TCL:2025' }],
      unit_conversions: [],
      validity_checks: ['same_unit'],
      denominator: null,
      assumptions: [],
      status: 'stable',
    },
    {
      method_id: 'fbs_import_dependency',
      method_version: '1.0',
      output_series_id: 'derived.import_dependency.fbs.2511',
      label: { en: 'Import dependency ratio', fr: 'Taux de dépendance aux importations' },
      formula: 'M / (P + M - X) * 100',
      inputs: [{ role: 'imports', series_id: 'faostat.fbs.2511.5611', source_release_id: 'faostat:FBS:2025' }],
      unit_conversions: [],
      validity_checks: ['positive_domestic_supply'],
      denominator: null,
      assumptions: [],
      status: 'stable',
    },
  ];

  const geographies: Geography[] = [
    {
      geo_id: 'm49:818',
      geo_type: 'country',
      label: { en: 'Egypt', fr: 'Égypte' },
      iso3: 'EGY',
      m49: '818',
      source_codes: [{ namespace: 'faostat_area', code: '59' }],
      valid_from: null,
      valid_to: null,
      parent_geo_ids: ['fao:5100'],
      successor_geo_ids: [],
      boundary: { boundary_id: 'ne-110m', vintage: '5.1.2' },
      mapping_status: 'mapped',
    },
    {
      geo_id: 'm49:854',
      geo_type: 'country',
      label: { en: 'Burkina Faso', fr: 'Burkina Faso' },
      iso3: 'BFA',
      m49: '854',
      source_codes: [{ namespace: 'faostat_area', code: '233' }],
      valid_from: null,
      valid_to: null,
      parent_geo_ids: ['fao:5100'],
      successor_geo_ids: [],
      boundary: { boundary_id: 'ne-110m', vintage: '5.1.2' },
      mapping_status: 'mapped',
    },
  ];

  const periods: Period[] = [
    {
      period_id: '2024',
      start: '2024-01-01',
      end: '2024-12-31',
      frequency: 'annual',
      label: { en: '2024', fr: '2024' },
      reference_year_policy: 'calendar_year',
      window_years: null,
      season: null,
      calendar: 'gregorian',
    },
    {
      period_id: 'met-2024',
      start: '2023-12-01',
      end: '2024-11-30',
      frequency: 'annual',
      label: { en: '2024 (Dec 2023–Nov 2024)', fr: '2024 (déc. 2023–nov. 2024)' },
      reference_year_policy: 'end_year',
      window_years: null,
      season: { name: { en: 'Dec–Nov', fr: 'déc.–nov.' }, months: [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
      calendar: 'meteorological_year',
    },
    {
      period_id: '2022-2024',
      start: '2022-01-01',
      end: '2024-12-31',
      frequency: 'multi_year',
      label: { en: '2022–2024', fr: '2022–2024' },
      reference_year_policy: 'mid_year',
      window_years: 3,
      season: null,
      calendar: 'gregorian',
    },
  ];

  const mkDom = (code: string, availability: 'in_agrinexus' | 'restricted_or_pending', owner_actions: number[] = []) => ({
    code,
    name: `${code} domain`,
    group: code,
    topic: 'Test',
    fao_date: '2026-01-01',
    official_url: `https://www.fao.org/faostat/en/#data/${code}`,
    bulk_url: `https://bulks-faostat.fao.org/production/${code}.zip`,
    file_size: '1KB',
    file_rows: 10,
    availability,
    reason: availability === 'restricted_or_pending'
      ? { en: 'Third-party terms pending verification (owner action 12, D-123).', fr: 'Conditions tierces en attente de vérification (action propriétaire 12, D-123).' }
      : null,
    owner_actions,
    decisions: availability === 'restricted_or_pending' ? ['D-123'] : [],
    licence_ids: [availability === 'restricted_or_pending' ? 'L-02' : 'L-01'],
    themes: [],
    series_count: availability === 'in_agrinexus' ? 1 : 0,
    experimental: code === 'LC',
    roadmap: {
      priority: availability === 'in_agrinexus' ? ('integrated' as const) : ('deferred' as const),
      proposed: true as const,
      reasons: {
        demand: { en: 'Test demand.', fr: 'Demande test.' },
        coverage: { en: 'Test coverage.', fr: 'Couverture test.' },
        quality: { en: 'Test quality.', fr: 'Qualité test.' },
        relevance: { en: 'Test relevance.', fr: 'Pertinence test.' },
        licence: { en: 'Test licence.', fr: 'Licence test.' },
        size: { en: 'Test size.', fr: 'Taille test.' },
      },
    },
  });

  const domains: DomainInventory = {
    schema_family_version: '1.16.0',
    release_id: 'fixture-0001',
    synthetic: true,
    catalogue_date: '2026-12-10',
    catalogue_url: 'https://bulks-faostat.fao.org/production/datasets_E.json',
    catalogue_sha256: 'a'.repeat(64),
    roadmap_status: 'proposed',
    non_faostat_note: { en: 'FishStatJ is not FAOSTAT.', fr: 'FishStatJ n’est pas FAOSTAT.' },
    counts: { total_live: 10, in_agrinexus: 9, at_source_not_integrated: 0, restricted_or_pending: 1 },
    domains: [
      mkDom('QCL', 'in_agrinexus'),
      mkDom('FS', 'in_agrinexus'),
      mkDom('CAHD', 'in_agrinexus'),
      mkDom('TCL', 'in_agrinexus'),
      mkDom('FBS', 'in_agrinexus'),
      mkDom('RL', 'in_agrinexus'),
      mkDom('SDGB', 'in_agrinexus'),
      mkDom('GT', 'in_agrinexus'),
      mkDom('LC', 'in_agrinexus'),
      mkDom('ET', 'in_agrinexus'),
      mkDom('TM', 'restricted_or_pending', [12]),
    ],
    supplementary_sources: [],
  };

  const sources: SourceRelease[] = [
    {
      source_release_id: 'faostat:QCL:2025',
      source_id: 'faostat',
      publisher: 'FAO',
      domain: 'QCL',
      source_url: 'https://bulks-faostat.fao.org/production/QCL.zip',
      edition: '2025-12-31',
      retrieval_utc: '2026-12-10T00:00:00Z',
      checksum: { algorithm: 'sha256', value: 'b'.repeat(64) },
      bytes: 100,
      etag: null,
      licence_id: 'L-14',
      licence: 'Apache-2.0',
      citation: 'Synthetic',
      permission_status: 'cleared',
      methodology_url: null,
      release_id: 'fixture-0001',
    },
  ];

  return {
    releaseId: 'fixture-0001',
    seriesById: new Map(seriesList.map((s) => [s.series_id, s])),
    sourceById: new Map(sources.map((s) => [s.source_release_id, s])),
    derivedBySeriesId: new Map(derivedList.map((d) => [d.output_series_id, d])),
    geographies,
    periods,
    domains,
    tradeItems: [{ item_code: '15', reporters: 2, rows: 9 }],
    tradeReporter: 'm49:854',
  };
}

function must<T>(v: T | null | undefined, label = 'value'): T {
  if (v === null || v === undefined) throw new Error(`Expected ${label} to be defined`);
  return v;
}

describe('Example Gallery core (M5-07, R-FAO-02)', () => {
  it('defines four thematic and two cross-theme examples with release-pinned round-tripping links', () => {
    const ctx = makeGalleryContext();
    expect(GALLERY_EXAMPLES.filter((e) => e.kind === 'thematic')).toHaveLength(4);
    expect(GALLERY_EXAMPLES.filter((e) => e.kind === 'cross_theme')).toHaveLength(2);

    const catalogue = {
      geographies: new Set(ctx.geographies.map((g) => g.geo_id)),
      periods: new Set(ctx.periods.map((p) => p.period_id)),
      series: new Set(ctx.seriesById.keys()),
    };

    for (const spec of GALLERY_EXAMPLES) {
      const evaluated = evaluateGalleryExample(spec, ctx);
      expect(evaluated.status, spec.id).toBe('ready');
      expect(evaluated.missingSeriesIds, spec.id).toEqual([]);
      expect(evaluated.blockedDomains, spec.id).toEqual([]);
      const hash = must(evaluated.targetHash, spec.id);
      expect(hash, spec.id).toContain(`r=${ctx.releaseId}`);

      const parsed = parseHash(hash);
      expect(parsed.issues, spec.id).toEqual([]);
      expect(parsed.state.release, spec.id).toBe(ctx.releaseId);

      const checked = validateAgainstCatalogue(parsed.state, catalogue);
      expect(checked.issues, spec.id).toEqual([]);
      expect(serialiseHash(checked.state), spec.id).toBe(hash);
    }
  });

  it('verifies R-BRAND-06 provenance tags for FAOSTAT, derived, and supplementary series', () => {
    const ctx = makeGalleryContext();
    for (const spec of GALLERY_EXAMPLES) {
      const evaluated = evaluateGalleryExample(spec, ctx);
      for (const inp of evaluated.inputs) {
        expect(inp.present, `${spec.id}:${inp.spec.seriesId}`).toBe(true);
        expect(inp.provenanceMatches, `${spec.id}:${inp.spec.seriesId}`).toBe(true);
        expect(inp.provenanceClass).toBe(inp.spec.expectedProvenance);
        if (inp.provenanceClass === 'derived') {
          expect(inp.methodId).toBe(inp.spec.expectedMethodId);
        }
      }
    }

    // Verify supplementary provenance tag resolution (e.g. UNICEF/WHO/World Bank JME).
    const suppSeries = makeSeries('unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT', null, 'NT_ANT_HAZ_NE2_MOD', 'PCNT', {
      source_id: 'unicef_jme',
      provenance_class: 'supplementary',
    });
    const baseSource = must([...ctx.sourceById.values()][0], 'baseSource');
    const suppSource: SourceRelease = {
      ...baseSource,
      source_release_id: 'unicef_jme:NUTRITION:2025',
      source_id: 'unicef_jme',
      publisher: 'UNICEF / WHO / World Bank',
      domain: null,
    };
    const suppCtx: GalleryContext = {
      ...ctx,
      seriesById: new Map([...ctx.seriesById, [suppSeries.series_id, suppSeries]]),
      sourceById: new Map([...ctx.sourceById, [suppSource.source_release_id, suppSource]]),
    };
    const foodEx = must(GALLERY_EXAMPLES[1], 'foodEx');
    const suppExample: GalleryExampleSpec = {
      ...foodEx,
      inputs: [{ seriesId: suppSeries.series_id, expectedProvenance: 'supplementary', roleKey: 'pou' }],
    };
    const evalSupp = evaluateGalleryExample(suppExample, suppCtx);
    const firstInput = must(evalSupp.inputs[0], 'firstInput');
    expect(firstInput.provenanceClass).toBe('supplementary');
    expect(firstInput.publisher).toBe('UNICEF / WHO / World Bank');
    expect(firstInput.provenanceMatches).toBe(true);
  });

  it('blocks an example with a clear notice when a required series is missing or a non-bilateral domain is restricted', () => {
    const ctx = makeGalleryContext();
    const prodEx = must(GALLERY_EXAMPLES[0], 'prodEx');
    const foodEx = must(GALLERY_EXAMPLES[1], 'foodEx');

    // Missing required series -> blocked, no broken link.
    const withoutCahd = new Map(ctx.seriesById);
    withoutCahd.delete('faostat.cahd.70040.6226');
    const missingEval = evaluateGalleryExample(foodEx, { ...ctx, seriesById: withoutCahd });
    expect(missingEval.status).toBe('blocked');
    expect(missingEval.missingSeriesIds).toEqual(['faostat.cahd.70040.6226']);
    expect(missingEval.targetHash).toBeNull();
    expect(missingEval.targetState).toBeNull();

    // Restricted non-bilateral domain -> blocked, citing the domain and owner actions.
    const baseDomains = must(ctx.domains, 'domains');
    const restrictedDomains: DomainInventory = {
      ...baseDomains,
      domains: baseDomains.domains.map((d) =>
        d.code === 'QCL'
          ? {
              ...d,
              availability: 'restricted_or_pending',
              reason: { en: 'Restricted in test.', fr: 'Restreint en test.' },
              owner_actions: [1],
            }
          : d,
      ),
    };
    const restrictedEval = evaluateGalleryExample(prodEx, { ...ctx, domains: restrictedDomains });
    expect(restrictedEval.status).toBe('blocked');
    expect(restrictedEval.blockedDomains.map((d) => d.code)).toEqual(['QCL']);
    expect(restrictedEval.blockedDomains[0]?.ownerActions).toEqual([1]);
    expect(restrictedEval.targetHash).toBeNull();
  });

  it('degrades the bilateral trade examples cleanly when TM bilateral shards are absent (owner action 12, D-123)', () => {
    const ctx = makeGalleryContext();
    const publicCtx: GalleryContext = { ...ctx, tradeItems: [], tradeReporter: null };

    const tradeEx = must(
      GALLERY_EXAMPLES.find((e) => e.id === 'bilateral-trade-supplier-concentration'),
      'tradeEx',
    );
    const evaluated = evaluateGalleryExample(tradeEx, publicCtx);
    expect(evaluated.status).toBe('partial_bilateral_absent');
    expect(evaluated.bilateralAvailable).toBe(false);
    expect(evaluated.bilateralDomain?.code).toBe('TM');
    expect(evaluated.bilateralDomain?.availability).toBe('restricted_or_pending');
    expect(evaluated.bilateralDomain?.ownerActions).toContain(12);
    // TCL national totals and FBS food balances remain reachable with the release pin.
    expect(evaluated.targetHash).toBe(`#/trade?v=1&r=${ctx.releaseId}&i=faostat.tcl.15.5610`);

    const crossEx = must(
      GALLERY_EXAMPLES.find((e) => e.id === 'cereal-production-trade-food-security'),
      'crossEx',
    );
    const crossEval = evaluateGalleryExample(crossEx, publicCtx);
    expect(crossEval.status).toBe('partial_bilateral_absent');
    expect(crossEval.targetHash).toContain(`r=${ctx.releaseId}`);
    expect(crossEval.targetHash).toContain('story=production-trade-food-security');
  });

  it('refuses calendar-vs-meteorological pairing without D-117 and pins sa=yt for the climate-yield example', () => {
    const ctx = makeGalleryContext();
    const climateEx = must(
      GALLERY_EXAMPLES.find((e) => e.id === 'temperature-anomaly-crop-yield'),
      'climateEx',
    );
    const et = must(ctx.seriesById.get('faostat.et.7020.7271'), 'et');
    const yld = must(ctx.seriesById.get('faostat.qcl.56.5412'), 'yld');
    const met2024 = must(ctx.periods.find((p) => p.period_id === 'met-2024'), 'met2024');
    const cal2024 = must(ctx.periods.find((p) => p.period_id === '2024'), 'cal2024');

    // Strict alignment must refuse calendar vs December–November meteorological year.
    expect(checkScatterPeriodPair(met2024, cal2024, et, yld, 'strict')).toBe('calendar_vs_meteorological');
    expect(checkScatterPeriodPair(met2024, cal2024, et, yld, 'yield_temperature')).toBeNull();

    const evaluated = evaluateGalleryExample(climateEx, ctx);
    expect(evaluated.status).toBe('ready');
    expect(evaluated.d117Audit).toEqual({
      strictRejectedReason: 'calendar_vs_meteorological',
      optInAllowed: true,
    });
    expect(evaluated.targetState?.scatter).toEqual({
      x: 'faostat.et.7020.7271',
      y: 'faostat.qcl.56.5412',
      alignment: 'yield_temperature',
    });
    expect(evaluated.targetHash).toContain('sa=yt');
  });

  it('maps each series entry back to every example that uses it and picks geographies dynamically', () => {
    expect(examplesForSeries('faostat.qcl.56.5412').map((e) => e.id)).toEqual([
      'production-and-yield',
      'cereal-production-trade-food-security',
      'temperature-anomaly-crop-yield',
    ]);
    expect(examplesForSeries('faostat.lc.6974.5007').map((e) => e.id)).toEqual(['environmental-comparison']);
    expect(examplesForSeries('faostat.unknown.1.1')).toEqual([]);

    const ctx = makeGalleryContext();
    expect(pickGalleryGeography(ctx.geographies)).toBe('m49:854');
    expect(pickGalleryTradeReporter(['m49:384', 'm49:854'])).toBe('m49:854');
    expect(pickGalleryTradeReporter([])).toBeNull();
  });
});
