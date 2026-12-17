// Unit tests for Share URLs, Reproduce metadata & recipe commands, and SVG/PNG captioning
// (M5-09; R-UX-04, R-FAO-04, R-EXP-02 to R-EXP-04, R-STAT-05, R-BRAND-01 to R-BRAND-06, P-SH-11 to P-SH-13).
import { describe, expect, it } from 'vitest';
import {
  buildImageCaptionLines,
  buildShareUrl,
  buildViewMetadataJson,
  buildViewRecipeCommand,
  composeCaptionedSvg,
  DEFAULT_VIEW,
  type ImageCaptionLabels,
  imageFileName,
  isoAccessDate,
  matchingGalleryExamples,
  parseHash,
  pinnedShareHash,
  type ReleaseManifest,
  type Series,
  type SourceRelease,
  type ViewState,
} from '@/core';
import { en } from '@/i18n/messages/en';
import { fr } from '@/i18n/messages/fr';

const labelsFrom = (dict: typeof en.exportImage.caption | typeof fr.exportImage.caption): ImageCaptionLabels => ({
  period: dict.period,
  source: dict.source,
  release: dict.release,
  licence: dict.licence,
  accessed: dict.accessed,
  boundaries: dict.boundaries,
  experimental: dict.experimental,
  notRankEligible: dict.notRankEligible,
  derived: (method) => dict.derived.replace('{{method}}', method),
  synthetic: dict.synthetic,
});

describe('Share URLs (R-UX-04, P-SH-11)', () => {
  const views: ViewState[] = [
    { ...DEFAULT_VIEW, module: 'agriculture', indicator: 'faostat.qcl.56.5412', period: '2024', geography: 'm49:854' },
    { ...DEFAULT_VIEW, module: 'food-security', indicator: 'faostat.fs.210041.6121', period: '2022-2024' },
    { ...DEFAULT_VIEW, module: 'trade', indicator: 'faostat.tcl.15.5610', geography: 'm49:818', partner: 'm49:643', period: '2024' },
    { ...DEFAULT_VIEW, module: 'climate', indicator: 'faostat.et.7020.7271', period: 'met-2024' },
    { ...DEFAULT_VIEW, module: 'compare', indicator: 'faostat.qcl.56.5412', compare: ['m49:854', 'm49:384'] },
    {
      ...DEFAULT_VIEW,
      module: 'compare',
      scatter: { x: 'faostat.et.7020.7271', y: 'faostat.qcl.56.5412', alignment: 'yield_temperature' },
      period: '2024',
    },
    { ...DEFAULT_VIEW, module: 'compare', geography: 'm49:854', commodity: '15', story: 'trade-exposure', storyReduction: 25 },
    { ...DEFAULT_VIEW, module: 'profile', geography: 'm49:854' },
  ];

  it('always pins r=<releaseId>, round-trips cleanly through parseHash, and carries zero unknown parameters', () => {
    for (const view of views) {
      const hash = pinnedShareHash(view, '2026-12-agri-fs-climate-16');
      expect(hash).toContain('r=2026-12-agri-fs-climate-16');
      const parsed = parseHash(hash);
      expect(parsed.issues).toEqual([]);
      expect(parsed.state.release).toBe('2026-12-agri-fs-climate-16');
      expect(parsed.state.module).toBe(view.module);
      expect(parsed.state.geography).toBe(view.geography);
    }
  });

  it('strips stray query strings and secrets from the base URL when building full share URLs', () => {
    const full = buildShareUrl(
      'https://bakodramane.github.io/AgriNexus_FAOSTAT/?token=secret123&debug=1#/overview?v=1',
      { ...DEFAULT_VIEW, module: 'trade', geography: 'm49:818', indicator: 'faostat.tcl.15.5610' },
      '2026-12-agri-fs-climate-16',
    );
    expect(full).toBe(
      'https://bakodramane.github.io/AgriNexus_FAOSTAT/#/trade/m49:818?v=1&r=2026-12-agri-fs-climate-16&i=faostat.tcl.15.5610',
    );
    expect(full).not.toContain('token');
    expect(full).not.toContain('secret');
    expect(full).not.toContain('debug');
  });
});

describe('Image captions and SVG composition (R-EXP-04, R-STAT-05, R-BRAND-06, P-SH-13)', () => {
  const baseSpec = {
    title: 'Maize yield',
    unit: 'kg/ha',
    periods: '2024',
    sources: [{ label: 'FAOSTAT QCL', edition: '2025-12-31', sourceReleaseId: 'faostat:QCL:2025-12-31' }],
    releaseId: '2026-12-agri-fs-climate-16',
    synthetic: false,
    licences: ['CC-BY-4.0'],
    accessDate: '2026-12-14',
    disclaimer: 'AgriNexus is an independent open-source project. Not an official FAO or UN product.',
  };

  it('includes every required field in EN and FR for charts, maps, derived, experimental, and bilateral TM images', () => {
    for (const [langName, dict] of [
      ['en', en.exportImage.caption],
      ['fr', fr.exportImage.caption],
    ] as const) {
      const labels = labelsFrom(dict);

      // Chart
      const chartText = buildImageCaptionLines({ ...baseSpec, kind: 'chart' }, labels).join('\n');
      expect(chartText, langName).toContain('Maize yield (kg/ha)');
      expect(chartText).toContain('2024');
      expect(chartText).toContain('FAOSTAT QCL');
      expect(chartText).toContain('2026-12-agri-fs-climate-16');
      expect(chartText).toContain('CC-BY-4.0');
      expect(chartText).toContain('2026-12-14');
      expect(chartText).toContain('independent open-source project');
      expect(chartText).not.toContain(dict.boundaries);

      // Map + derived + experimental + bilateral TM + synthetic
      const fullMapText = buildImageCaptionLines(
        {
          ...baseSpec,
          kind: 'map',
          synthetic: true,
          boundaryAttribution: 'Natural Earth v5.1.2 (public domain)',
          boundaryDisclaimer: 'Boundaries shown do not imply official endorsement.',
          derivedMethod: 'production / area harvested',
          experimental: true,
          bilateralThirdPartyNote: dict.bilateralThirdParty,
        },
        labels,
      ).join('\n');

      expect(fullMapText).toContain('Natural Earth v5.1.2');
      expect(fullMapText).toContain('Boundaries shown do not imply official endorsement.');
      expect(fullMapText).toContain('production / area harvested');
      expect(fullMapText).toContain(dict.experimental);
      expect(fullMapText).toContain('UNSD');
      expect(fullMapText).toContain('Eurostat');
      expect(fullMapText).toContain(dict.synthetic);
    }
  });

  it('embeds header, graphic, complete legend (including no-data and hatched classes), and caption elements inside SVG', () => {
    const captionLines = buildImageCaptionLines(
      {
        ...baseSpec,
        kind: 'map',
        boundaryAttribution: 'Natural Earth v5.1.2',
        boundaryDisclaimer: 'Neutral boundary disclaimer.',
      },
      labelsFrom(en.exportImage.caption),
    );
    const composed = composeCaptionedSvg({
      innerSvg: '<svg viewBox="0 0 960 470" width="960" height="470"><rect width="960" height="470" fill="#eee"/></svg>',
      innerWidth: 960,
      innerHeight: 470,
      title: 'Maize yield — 2024',
      subtitle: 'kg/ha',
      scheme: 'light',
      legend: {
        title: 'kg/ha',
        swatches: [
          { label: '0 to 2,000', colour: '#d9f0a3' },
          { label: 'No data', colour: '#ebeae4' },
          { label: 'Reported without number / censored', hatch: 'reported' },
          { label: 'Disputed boundary', hatch: 'disputed' },
        ],
        notes: ['Censored values keep published text.'],
      },
      captionLines,
    });

    expect(composed.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(composed.svg).toContain('data-export-section="legend"');
    expect(composed.svg).toContain('agrinexus-export-hatch-reported');
    expect(composed.svg).toContain('agrinexus-export-hatch-disputed');
    expect(composed.svg).toContain('No data');
    expect(composed.svg).toContain('Censored values keep published text.');
    expect(composed.svg).toContain('data-export-section="caption"');
    expect(composed.svg).toContain('2026-12-agri-fs-climate-16');
    expect(composed.svg).toContain('Natural Earth v5.1.2');
    expect(composed.svg).toContain('Neutral boundary disclaimer.');
    expect(composed.width).toBeGreaterThan(960);
    expect(composed.height).toBeGreaterThan(560);
  });

  it('formats safe image file names with release ID and _SYNTHETIC only on synthetic releases', () => {
    expect(imageFileName('fixture-0001', true, 'faostat.qcl.56.5412_2024_map', 'svg')).toBe(
      'agrinexus_fixture-0001_faostat.qcl.56.5412_2024_map_SYNTHETIC.svg',
    );
    expect(imageFileName('2026-12-agri-fs-climate-16', false, 'faostat.et.7020.7271_map', 'png')).toBe(
      'agrinexus_2026-12-agri-fs-climate-16_faostat.et.7020.7271_map.png',
    );
    expect(isoAccessDate('2026-12-14T22:15:00.000Z')).toBe('2026-12-14');
  });
});

describe('Generated recipe commands and view metadata JSON (R-FAO-04, R-EXP-02)', () => {
  it('generates runnable TypeScript recipe commands strictly from validated release and series IDs', () => {
    const cmd = buildViewRecipeCommand('2026-12-agri-fs-climate-16', [
      'faostat.qcl.56.5412',
      'faostat.et.7020.7271',
      'faostat.qcl.56.5412', // duplicate
      'invalid; rm -rf /', // rejected
    ]);
    expect(cmd).toBe(
      [
        '# Release: 2026-12-agri-fs-climate-16',
        'node recipes/typescript/read_release_shard.ts --releases-dir releases --series faostat.qcl.56.5412',
        'node recipes/typescript/read_release_shard.ts --releases-dir releases --series faostat.et.7020.7271',
      ].join('\n'),
    );
    expect(cmd).not.toContain('rm -rf');
  });

  it('matches gallery examples for active series and cross-theme views', () => {
    const ids = matchingGalleryExamples(['faostat.qcl.56.5412'], { ...DEFAULT_VIEW, module: 'agriculture' });
    expect(ids).toContain('production-and-yield');
    const cross = matchingGalleryExamples([], {
      ...DEFAULT_VIEW,
      module: 'compare',
      scatter: { x: 'faostat.et.7020.7271', y: 'faostat.qcl.56.5412', alignment: 'yield_temperature' },
    });
    expect(cross).toContain('temperature-anomaly-crop-yield');
  });

  it('builds R-EXP-02 view metadata JSON with release, filters, transformations, sources, and licences', () => {
    const manifest = {
      schema_family_version: '1.16.0',
      release_id: 'fixture-0001',
      synthetic: true,
      build: { built_at: '2026-12-14T00:00:00Z' },
    } as unknown as ReleaseManifest;
    const series = {
      series_id: 'faostat.qcl.56.5412',
      label: { en: 'Maize yield', fr: 'Rendement du maïs' },
      provenance_class: 'faostat',
      domain: 'QCL',
      item: { code: '56', label: { en: 'Maize', fr: 'Maïs' } },
      element: { code: '5412', label: { en: 'Yield', fr: 'Rendement' } },
      unit: { code: 'kg/ha', label: { en: 'kg/ha', fr: 'kg/ha' }, multiplier: 1 },
      licence_id: 'L-01',
      citation: 'FAOSTAT QCL',
      status: 'active',
    } as unknown as Series;
    const source = {
      source_release_id: 'faostat:QCL:2025-12-31',
      publisher: 'FAO',
      domain: 'QCL',
      edition: '2025-12-31',
      retrieval_utc: '2026-12-14T00:00:00Z',
      source_url: 'https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip',
      checksum: { algorithm: 'sha256', value: '0'.repeat(64) },
      licence_id: 'L-01',
      licence: 'CC-BY-4.0',
      citation: 'FAOSTAT QCL',
    } as unknown as SourceRelease;

    const meta = buildViewMetadataJson({
      viewType: 'compare_trends',
      release: { manifest, manifestSha256: 'a'.repeat(64) },
      shareHash: '#/compare?v=1&r=fixture-0001&i=faostat.qcl.56.5412',
      series: [series],
      sources: [source, source],
      filters: { geographies: ['m49:854', 'm49:384'] },
      transformations: ['aligned_multi_area_trends'],
      disclaimer: { en: 'Independent EN', fr: 'Indépendant FR' },
      exportedAt: '2026-12-14T22:00:00Z',
    });

    expect(meta.view_type).toBe('compare_trends');
    expect(meta.synthetic).toBe(true);
    expect((meta.release as { release_id: string }).release_id).toBe('fixture-0001');
    expect(meta.transformations).toEqual(['aligned_multi_area_trends']);
    expect((meta.sources as unknown[]).length).toBe(1);
    expect((meta.series as { series_id: string }[])[0]?.series_id).toBe('faostat.qcl.56.5412');
  });
});
