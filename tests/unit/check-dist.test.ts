// @vitest-environment node
// Production allowlist (R-REL-05): scripts/check-dist.mjs must refuse fixture and synthetic artefacts,
// files outside the allowlist, uncleared licences, and tampered release files.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { productionPackages, renderNotices } from '../../scripts/third-party-notices.mjs';

let dist: string;
const PACKAGES = productionPackages();
const NOTICES = renderNotices(PACKAGES);

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

function put(rel: string, body: string) {
  const path = join(dist, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
}

function run(extraArgs: string[] = []) {
  const r = spawnSync(process.execPath, ['scripts/check-dist.mjs', dist, ...extraArgs], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout, err: r.stderr };
}

/** A minimal real-looking release in dist/data: shard listed with its hash, pointer with the manifest hash. */
function release(
  id: string,
  opts: {
    synthetic?: boolean;
    licence?: string;
    shard?: string;
    entry?: boolean;
    series?: Record<string, unknown>[];
    sources?: Record<string, unknown>[];
    domains?: Record<string, unknown>;
  } = {},
) {
  const shard = opts.shard ?? JSON.stringify({ release_id: id, synthetic: opts.synthetic ?? false, rows: [] });
  const shardPath = 'shards/faostat.qcl.56.5510/2020-2029.json';
  put(`data/${id}/${shardPath}`, shard);
  const files = [{ path: shardPath, kind: 'shard', schema: 'shard', sha256: sha(shard), bytes: Buffer.byteLength(shard) }];
  if (opts.series) {
    const body = JSON.stringify(opts.series);
    put(`data/${id}/catalogue/series.json`, body);
    files.push({ path: 'catalogue/series.json', kind: 'catalogue', schema: 'series', sha256: sha(body), bytes: Buffer.byteLength(body) });
  }
  if (opts.sources) {
    const body = JSON.stringify(opts.sources);
    put(`data/${id}/catalogue/source-releases.json`, body);
    files.push({ path: 'catalogue/source-releases.json', kind: 'catalogue', schema: 'source-release', sha256: sha(body), bytes: Buffer.byteLength(body) });
  }
  if (opts.domains) {
    const body = JSON.stringify(opts.domains);
    put(`data/${id}/catalogue/domains.json`, body);
    files.push({ path: 'catalogue/domains.json', kind: 'catalogue', schema: 'domain-inventory', sha256: sha(body), bytes: Buffer.byteLength(body) });
  }
  const licences = [{ licence_id: opts.licence ?? 'L-01', licence: 'CC BY 4.0', permission_status: 'cleared' }];
  // The release entry (contracts 1.9.0): every file but the shards; the manifest lists it.
  const entry = JSON.stringify({ release_id: id, synthetic: opts.synthetic ?? false, scope: 'entry', licences, files: [] });
  if (opts.entry) {
    put(`data/${id}/entry.json`, entry);
    files.push({ path: 'entry.json', kind: 'index', schema: 'release-manifest', sha256: sha(entry), bytes: Buffer.byteLength(entry) });
  }
  const manifest = JSON.stringify({ release_id: id, synthetic: opts.synthetic ?? false, licences, files });
  put(`data/${id}/manifest.json`, manifest);
  put(
    'data/current.json',
    JSON.stringify({
      release_id: id,
      synthetic: false,
      manifest: `${id}/manifest.json`,
      manifest_sha256: sha(manifest),
      ...(opts.entry ? { entry: `${id}/entry.json`, entry_sha256: sha(entry) } : {}),
    }),
  );
}

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), 'agrinexus-dist-'));
  put('index.html', '<!doctype html><script type="module" src="/assets/index-abc.js"></script>');
  put('assets/index-abc.js', 'console.log("app")');
  put('assets/index-abc.css', 'body{}');
  put('THIRD_PARTY_NOTICES.txt', NOTICES);
});

afterEach(() => rmSync(dist, { recursive: true, force: true }));

describe('check:dist', () => {
  it('refuses a build without its third-party notices, or with a package left out', () => {
    rmSync(join(dist, 'THIRD_PARTY_NOTICES.txt'));
    expect(run().status).toBe(1);
    expect(run().err).toContain('THIRD_PARTY_NOTICES.txt is missing');
    put('THIRD_PARTY_NOTICES.txt', renderNotices(PACKAGES.slice(1)));
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain(`${PACKAGES[0]?.name}@${PACKAGES[0]?.version}: missing`);
  });

  it('accepts an app-only build', () => {
    expect(run().status).toBe(0);
  });

  it('accepts the one tab icon at the site root, and refuses a missing, foreign, or doubled icon link (D-155)', () => {
    const page = (links: string) => `<!doctype html><head>${links}</head><script type="module" src="/assets/index-abc.js"></script>`;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24"/></svg>';
    put('favicon.svg', svg);
    put('index.html', page('<link rel="icon" type="image/svg+xml" href="/AgriNexus_FAOSTAT/favicon.svg" />'));
    expect(run().status).toBe(0);
    put('index.html', page('<link rel="icon" href="https://example.org/icon.png" />'));
    expect(run().err).toContain('names an icon that is not dist/favicon.svg');
    put('index.html', page('<link rel="icon" href="/favicon.svg" /><link rel="icon" href="/favicon.svg" />'));
    expect(run().err).toContain('2 icon links, not one');
    rmSync(join(dist, 'favicon.svg'));
    put('index.html', page('<link rel="icon" href="/favicon.svg" />'));
    expect(run().err).toContain('names an icon that is not dist/favicon.svg');
  });

  it('accepts a cleared, untampered real release', () => {
    release('2026-12');
    const r = run();
    expect(r.err).toBe('');
    expect(r.status).toBe(0);
  });

  it('fails when a fixture path reaches dist/', () => {
    put('fixtures/faostat/QCL/data.json', '{}');
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('not in the allowlist: fixtures/faostat/QCL/data.json');
    expect(r.err).toContain('fixture or synthetic path: fixtures/faostat/QCL/data.json');
  });

  it('fails for a fixture release copied into data/', () => {
    release('fixture-0001', { synthetic: true, licence: 'L-14' });
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('fixture or synthetic path: data/fixture-0001/manifest.json');
    expect(r.err).toContain('synthetic document: data/fixture-0001/manifest.json');
    expect(r.err).toContain('licence L-14 is not cleared for publication');
  });

  it('fails for a synthetic release under an innocent name', () => {
    release('2026-12', { synthetic: true });
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('release is not marked synthetic: false');
  });

  it('fails for fixture markers inside bundles', () => {
    put('assets/index-abc.js', 'fetch("/fixtures/release/series.yaml")');
    put('assets/other.js', 'const s = "Synthetic test data, not real statistics";');
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('fixture marker "fixtures/release" in assets/index-abc.js');
    expect(r.err).toContain('fixture marker "Synthetic test data" in assets/other.js');
  });

  it('fails for files outside the allowlist', () => {
    put('data.csv', 'a,b');
    put('assets/notes.txt', 'x');
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('not in the allowlist: data.csv');
    expect(r.err).toContain('not in the allowlist: assets/notes.txt');
  });

  it('fails for pending or unknown licences', () => {
    release('2026-12', { licence: 'L-99' });
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('licence L-99 is not cleared for publication');
  });

  it('fails when a release file was changed after the manifest was written', () => {
    release('2026-12');
    put('data/2026-12/shards/faostat.qcl.56.5510/2020-2029.json', '{"rows":[[1]]}');
    put('data/2026-12/catalogue/extra.json', '[]');
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('hash or size differs');
    expect(r.err).toContain('data/2026-12/catalogue/extra.json: not listed in data/2026-12/manifest.json');
  });

  it('fails when current.json does not match its manifest', () => {
    release('2026-12');
    put(
      'data/current.json',
      JSON.stringify({ release_id: '2026-12', synthetic: false, manifest: '2026-12/manifest.json', manifest_sha256: '0'.repeat(64) }),
    );
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('data/current.json: manifest hash differs');
  });

  it('accepts a release with its entry, and fails when the pointer does not match the entry', () => {
    release('2026-12', { entry: true });
    expect(run().err).toBe('');
    const pointer = JSON.parse(readFileSync(join(dist, 'data/current.json'), 'utf8')) as Record<string, unknown>;
    put('data/current.json', JSON.stringify({ ...pointer, entry_sha256: '0'.repeat(64) }));
    let r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('data/current.json: entry hash differs');
    rmSync(join(dist, 'data/2026-12/entry.json'));
    put('data/current.json', JSON.stringify(pointer));
    r = run();
    expect(r.err).toContain('points at a missing entry');
  });

  it('refuses bilateral trade flow shards, trade indexes, and regional shares while owner action 12 is open (M5-01)', () => {
    release('2026-12');
    const manifest = JSON.parse(readFileSync(join(dist, 'data/2026-12/manifest.json'), 'utf8')) as {
      files: { path: string; kind: string; schema: string; sha256: string; bytes: number }[];
    };
    const tradeShard = JSON.stringify({ release_id: '2026-12', synthetic: false, rows: [] });
    const tradeIndex = JSON.stringify({ release_id: '2026-12', synthetic: false, files: [] });
    const tradeRegions = JSON.stringify({ release_id: '2026-12', synthetic: false, flows: [] });
    for (const [path, body, kind, schema] of [
      ['trade/15/fao-59/2020-2029.json', tradeShard, 'shard', 'trade-shard'],
      ['index/trade/15.json', tradeIndex, 'index', 'trade-index'],
      ['index/trade/15-regions.json', tradeRegions, 'index', 'trade-regions'],
    ] as const) {
      put(`data/2026-12/${path}`, body);
      manifest.files.push({ path, kind, schema, sha256: sha(body), bytes: Buffer.byteLength(body) });
    }
    const body = JSON.stringify(manifest);
    put('data/2026-12/manifest.json', body);
    const pointer = JSON.parse(readFileSync(join(dist, 'data/current.json'), 'utf8')) as Record<string, unknown>;
    put('data/current.json', JSON.stringify({ ...pointer, manifest_sha256: sha(body) }));

    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('not in the allowlist: data/2026-12/trade/15/fao-59/2020-2029.json');
    expect(r.err).toContain('local-only bilateral trade artefact (owner action 12): data/2026-12/trade/15/fao-59/2020-2029.json');
    expect(r.err).toContain('local-only bilateral trade artefact (owner action 12): data/2026-12/index/trade/15.json');
    expect(r.err).toContain('local-only bilateral trade artefact (owner action 12): data/2026-12/index/trade/15-regions.json');
    expect(r.err).toContain('bilateral trade file entry (trade/15/fao-59/2020-2029.json) is local-only');
  });

  it('refuses bilateral trade metadata, L-02 licence, TM domain, and partner CSVs even without trade shards (M5-01)', () => {
    release('2026-12', {
      licence: 'L-02',
      entry: true,
      sources: [{ source_release_id: 'faostat:TM:2025-12-22', source_id: 'faostat', domain: 'TM', licence_id: 'L-02' }],
    });
    const manifest = JSON.parse(readFileSync(join(dist, 'data/2026-12/manifest.json'), 'utf8')) as Record<string, unknown>;
    manifest.counts = { trade_observations: 12 };
    manifest.trade = [{ item_code: '15', index: 'index/trade/15.json', regions: 'index/trade/15-regions.json', rows: 12 }];
    const mBody = JSON.stringify(manifest);
    put('data/2026-12/manifest.json', mBody);
    const pointer = JSON.parse(readFileSync(join(dist, 'data/current.json'), 'utf8')) as Record<string, unknown>;
    put('data/current.json', JSON.stringify({ ...pointer, manifest_sha256: sha(mBody) }));

    put('agrinexus_2026-12_trade_15_fao-59_import_value_2024.csv', 'reporter,partner,value\n59,185,100\n');
    put('data/2026-12/partners.csv', 'partner,value\n185,100\n');

    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('licence L-02 is local-only while owner action 12 is open');
    expect(r.err).toContain('domain TM is local-only while owner action 12 is open');
    expect(r.err).toContain('bilateral trade observations (12) are local-only while owner action 12 is open');
    expect(r.err).toContain('bilateral trade metadata (trade[].index/regions/rows) is local-only while owner action 12 is open');
    expect(r.err).toContain('local-only bilateral trade artefact (owner action 12): agrinexus_2026-12_trade_15_fao-59_import_value_2024.csv');
    expect(r.err).toContain('local-only bilateral trade artefact (owner action 12): data/2026-12/partners.csv');
  });

  it('still accepts non-bilateral national trade totals (TCL) and food balances (FBS) under L-01 (M5-01)', () => {
    release('2026-12', {
      entry: true,
      sources: [
        { source_release_id: 'faostat:TCL:2026-07-24', source_id: 'faostat', domain: 'TCL', licence_id: 'L-01' },
        { source_release_id: 'faostat:FBS:2026-11-23', source_id: 'faostat', domain: 'FBS', licence_id: 'L-01' },
      ],
      series: [
        {
          series_id: 'faostat.tcl.15.5622',
          source_id: 'faostat',
          domain: 'TCL',
          licence_id: 'L-01',
          status: 'stable',
          rank_eligible: true,
          themes: [{ id: 'trade.totals' }],
          label: { en: 'Wheat import value', fr: 'Valeur des importations de blé' },
        },
        {
          series_id: 'faostat.fbs.2511.5511',
          source_id: 'faostat',
          domain: 'FBS',
          licence_id: 'L-01',
          status: 'stable',
          rank_eligible: true,
          themes: [{ id: 'trade.food_balances' }],
          label: { en: 'Wheat production (food balances)', fr: 'Production de blé (bilans alimentaires)' },
        },
      ],
    });
    const r = run();
    expect(r.err).toBe('');
    expect(r.status).toBe(0);
  });

  it('accepts untampered bilateral trade shards when an allowlist explicitly enables owner-approved publication (M5-01 reversibility)', () => {
    release('2026-12', { licence: 'L-02' });
    const manifest = JSON.parse(readFileSync(join(dist, 'data/2026-12/manifest.json'), 'utf8')) as {
      files: { path: string; kind: string; schema: string; sha256: string; bytes: number }[];
    };
    const tradeShard = JSON.stringify({ release_id: '2026-12', synthetic: false, rows: [] });
    const tradeIndex = JSON.stringify({ release_id: '2026-12', synthetic: false, files: [] });
    const tradeRegions = JSON.stringify({ release_id: '2026-12', synthetic: false, flows: [] });
    for (const [path, body, kind, schema] of [
      ['trade/15/fao-59/2020-2029.json', tradeShard, 'shard', 'trade-shard'],
      ['index/trade/15.json', tradeIndex, 'index', 'trade-index'],
      ['index/trade/15-regions.json', tradeRegions, 'index', 'trade-regions'],
    ] as const) {
      put(`data/2026-12/${path}`, body);
      manifest.files.push({ path, kind, schema, sha256: sha(body), bytes: Buffer.byteLength(body) });
    }
    const body = JSON.stringify(manifest);
    put('data/2026-12/manifest.json', body);
    const pointer = JSON.parse(readFileSync(join(dist, 'data/current.json'), 'utf8')) as Record<string, unknown>;
    put('data/current.json', JSON.stringify({ ...pointer, manifest_sha256: sha(body) }));

    // Simulate the single reversible change in config/publish-allowlist.json after owner action 12 closes.
    const baseAllowlist = JSON.parse(readFileSync('config/publish-allowlist.json', 'utf8')) as Record<string, unknown>;
    const customAllowlist = {
      ...baseAllowlist,
      files: [...(baseAllowlist.files as string[]), 'data/*/index/trade/*.json', 'data/*/trade/*/*/*.json'],
      local_only_licences: [],
      local_only_domains: [],
      local_only_paths: ['**/*trade*.csv', '**/*partner*.csv'],
    };
    const allowlistPath = join(tmpdir(), `agrinexus-allowlist-${Date.now()}.json`);
    writeFileSync(allowlistPath, JSON.stringify(customAllowlist));
    try {
      expect(run(['--allowlist', allowlistPath]).err).toBe('');
      put('data/2026-12/trade/15/fao-59/2020-2029.json', '{"rows":[[1]]}');
      put('data/2026-12/trade/15/notes.txt', 'x');
      const r = run(['--allowlist', allowlistPath]);
      expect(r.status).toBe(1);
      expect(r.err).toContain('data/2026-12/trade/15/fao-59/2020-2029.json: hash or size differs');
      expect(r.err).toContain('data/2026-12/trade/15/notes.txt');
    } finally {
      rmSync(allowlistPath, { force: true });
    }
  });

  it('accepts properly labelled experimental MODIS land cover and refuses unlabelled or rankable experimental series (M4-08)', () => {
    const validModis = {
      series_id: 'faostat.lc.6974.5007',
      source_id: 'faostat',
      domain: 'LC',
      licence_id: 'L-06',
      status: 'experimental',
      rank_eligible: false,
      themes: [{ id: 'climate.land_and_irrigation' }],
      label: { en: 'Tree-covered area, MODIS (experimental)', fr: 'Surface couverte d’arbres, MODIS (expérimental)' },
    };
    release('2026-12', { series: [validModis] });
    expect(run().status).toBe(0);

    // Missing status: experimental on LC
    release('2026-12', { series: [{ ...validModis, status: 'stable' }] });
    let r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('experimental series is missing status "experimental"');

    // Missing bilingual experimental label (EN or FR)
    release('2026-12', { series: [{ ...validModis, label: { en: 'Tree-covered area, MODIS', fr: 'Surface couverte d’arbres, MODIS' } }] });
    r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('experimental series is missing its bilingual experimental label');

    // Experimental series marked rank_eligible: true
    release('2026-12', { series: [{ ...validModis, rank_eligible: true }] });
    r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('experimental series must have rank_eligible: false');

    // Climate-only experimental series without its label
    release('2026-12', {
      series: [
        {
          series_id: 'faostat.et.7020.7271',
          source_id: 'faostat',
          domain: 'ET',
          licence_id: 'L-01',
          status: 'experimental',
          rank_eligible: false,
          themes: [{ id: 'climate.temperature' }],
          label: { en: 'Temperature change', fr: 'Variation de température' },
        },
      ],
    });
    r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('experimental series is missing its bilingual experimental label');
  });

  it('refuses any series with an uncleared, unknown, or tests-only licence in catalogue/series.json (M4-08, R-DATA-04)', () => {
    const baseSeries = {
      series_id: 'faostat.et.7020.7271',
      source_id: 'faostat',
      domain: 'ET',
      status: 'stable',
      rank_eligible: true,
      themes: [{ id: 'climate.temperature' }],
      label: { en: 'Temperature change', fr: 'Variation de température' },
    };
    for (const badLicence of ['L-14', 'L-99', undefined]) {
      release('2026-12', { series: [{ ...baseSeries, ...(badLicence ? { licence_id: badLicence } : {}) }] });
      const r = run();
      expect(r.status).toBe(1);
      expect(r.err).toMatch(/licence .*not cleared|licence is missing/);
    }
  });

  it('refuses quarantined M7 climate and IPC inputs (CHIRPS, Crop Calendar, CROPGRIDS, IPC) (M4-08, P-CL-08, P-CL-09)', () => {
    for (const [licenceId, sourceId, seriesId] of [
      ['L-09', 'chirps', 'chirps.precip.anomaly'],
      ['L-10', 'crop_calendar', 'crop_calendar.millet.season'],
      ['L-11', 'cropgrids', 'cropgrids.millet.weights'],
      ['L-08', 'ipc', 'ipc.acute.phase'],
    ] as const) {
      release('2026-12', {
        licence: licenceId,
        series: [
          {
            series_id: seriesId,
            source_id: sourceId,
            domain: sourceId.toUpperCase(),
            licence_id: licenceId,
            status: 'experimental',
            rank_eligible: false,
            themes: [{ id: 'climate.water' }],
            label: { en: `${sourceId} (experimental)`, fr: `${sourceId} (expérimental)` },
          },
        ],
        sources: [{ source_release_id: `${sourceId}:2026`, source_id: sourceId, licence_id: licenceId }],
      });
      const r = run();
      expect(r.status).toBe(1);
      expect(r.err).toContain(`licence ${licenceId} is quarantined`);
      expect(r.err).toContain(`source ${sourceId} is quarantined`);
    }
    // Quarantined path segment is also refused even under an innocent licence.
    put('data/2026-12/shards/chirps.precip/2020-2029.json', '{"rows":[]}');
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('fixture or synthetic path: data/2026-12/shards/chirps.precip/2020-2029.json');
  });

  it('refuses a domains.json that lists TM bilateral as in_agrinexus while owner action 12 is open, and accepts restricted_or_pending (M5-06)', () => {
    release('2026-12', {
      domains: {
        schema_family_version: '1.16.0',
        release_id: '2026-12',
        synthetic: false,
        domains: [
          { code: 'QCL', availability: 'in_agrinexus' },
          { code: 'TM', availability: 'restricted_or_pending' },
        ],
      },
    });
    expect(run().err).toBe('');
    expect(run().status).toBe(0);

    release('2026-12', {
      domains: {
        schema_family_version: '1.16.0',
        release_id: '2026-12',
        synthetic: false,
        domains: [
          { code: 'QCL', availability: 'in_agrinexus' },
          { code: 'TM', availability: 'in_agrinexus' },
        ],
      },
    });
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('domain TM cannot be listed as in_agrinexus while owner action 12 is open');
  });

  describe('source scope: FAOSTAT and Natural Earth only (D-142)', () => {
    const faostatSeries = {
      series_id: 'faostat.fs.210250.6132',
      source_id: 'faostat',
      domain: 'FS',
      licence_id: 'L-01',
      status: 'stable',
      rank_eligible: true,
      themes: [{ id: 'food_security.undernourishment' }],
      label: { en: 'Stunted children under 5 (number)', fr: 'Enfants de moins de 5 ans souffrant de retard de croissance (nombre)' },
    };
    const unicefSeries = {
      ...faostatSeries,
      series_id: 'unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT',
      source_id: 'unicef_jme',
      domain: 'NUTRITION',
      licence_id: 'L-07',
      status: 'experimental',
    };
    const derivedSeries = { ...faostatSeries, series_id: 'derived.per_capita.qcl.1717.5510', source_id: null, provenance_class: 'derived', domain: 'QCL' };
    const faostatSources = [
      { source_release_id: 'faostat:FS:2026-11-23', source_id: 'faostat', domain: 'FS', licence_id: 'L-01' },
      { source_release_id: 'natural_earth:admin0:v5.1.2', source_id: 'natural_earth:admin0-countries:v5.1.2', licence_id: 'L-12' },
    ];

    it('accepts a release of FAOSTAT and Natural Earth sources, with a derived series that has no source of its own', () => {
      release('2026-12-faostat-ne-21', { series: [faostatSeries, derivedSeries], sources: faostatSources });
      put('index.html', '<html></html>');
      put('THIRD_PARTY_NOTICES.txt', NOTICES);
      expect(run().err).not.toMatch(/source scope|excluded source/);
    });

    it('fails when a unicef_jme shard is planted in dist/ (shard directory and content)', () => {
      release('2026-12-faostat-ne-21', { series: [faostatSeries], sources: faostatSources });
      put('data/2026-12-faostat-ne-21/shards/unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT/2020-2029.json', JSON.stringify({ rows: [] }));
      const r = run();
      expect(r.status).toBe(1);
      expect(r.err).toMatch(/excluded source|file of an excluded source/);
    });

    it('fails when the catalogue lists a unicef_jme series or source, whatever its licence status', () => {
      release('2026-12-faostat-ne-21', { series: [faostatSeries, unicefSeries], sources: [...faostatSources, { source_release_id: 'unicef_jme:NUTRITION:2026-12-19', source_id: 'unicef_jme', licence_id: 'L-07' }] });
      const r = run();
      expect(r.status).toBe(1);
      expect(r.err).toMatch(/series unicef_jme\.nutrition\.NT_ANT_HAZ_NE2_MOD\.PCNT belongs to an excluded source/);
      expect(r.err).toMatch(/source unicef_jme is outside this edition's source scope/);
    });

    it('fails on a UNICEF SDMX URL or series id inside a bundle, but not on FAOSTAT text that names JME as FAO\'s source', () => {
      release('2026-12-faostat-ne-21', { series: [faostatSeries], sources: faostatSources });
      put('index.html', '<html></html>');
      put('assets/app.js', "fetch('https://sdmx.data.unicef.org/ws/public/sdmxapi/rest/data/UNICEF,NUTRITION,1.0/')");
      let r = run();
      expect(r.status).toBe(1);
      expect(r.err).toMatch(/excluded source "sdmx\.data\.unicef\.org" in assets\/app\.js/);
      put('assets/app.js', "const id = 'unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT';");
      r = run();
      expect(r.err).toMatch(/excluded source "unicef_jme\." in assets\/app\.js/);
      put('assets/app.js', "const note = 'FAO compiles these estimates from the Joint Malnutrition Estimates (JME).';");
      r = run();
      expect(r.err).not.toMatch(/excluded source/);
    });

    it('lets only the catalogue inventory name the UNICEF feed, as a source not included in the release', () => {
      const domains = {
        domains: [],
        supplementary_sources: [{ source_id: 'unicef_jme', availability: 'restricted_or_pending', official_url: 'https://sdmx.data.unicef.org/ws/public/sdmxapi/rest/dataflow/UNICEF/NUTRITION/1.0' }],
      };
      release('2026-12-faostat-ne-21', { series: [faostatSeries], sources: faostatSources, domains });
      expect(run().err).not.toMatch(/excluded source|source scope/);
      // The same text in a shard is refused.
      release('2026-12-faostat-ne-21', { series: [faostatSeries], sources: faostatSources, shard: JSON.stringify({ rows: [], url: 'https://sdmx.data.unicef.org/' }) });
      expect(run().err).toMatch(/excluded source "sdmx\.data\.unicef\.org"/);
    });
  });

  it('exits 2 without a build', () => {
    rmSync(join(dist, 'index.html'));
    expect(run().status).toBe(2);
  });
});
