// Production allowlist (R-REL-05): scripts/check-dist.mjs must refuse fixture and synthetic artefacts,
// files outside the allowlist, uncleared licences, and tampered release files.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

let dist: string;

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

function put(rel: string, body: string) {
  const path = join(dist, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
}

function run() {
  const r = spawnSync(process.execPath, ['scripts/check-dist.mjs', dist], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout, err: r.stderr };
}

/** A minimal real-looking release in dist/data: shard listed with its hash, pointer with the manifest hash. */
function release(id: string, opts: { synthetic?: boolean; licence?: string; shard?: string; entry?: boolean } = {}) {
  const shard = opts.shard ?? JSON.stringify({ release_id: id, synthetic: opts.synthetic ?? false, rows: [] });
  const shardPath = 'shards/faostat.qcl.56.5510/2020-2029.json';
  put(`data/${id}/${shardPath}`, shard);
  const files = [{ path: shardPath, kind: 'shard', schema: 'shard', sha256: sha(shard), bytes: Buffer.byteLength(shard) }];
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
});

afterEach(() => rmSync(dist, { recursive: true, force: true }));

describe('check:dist', () => {
  it('accepts an app-only build', () => {
    expect(run().status).toBe(0);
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

  it('accepts trade shards, their index, and the regional sums listed in the manifest (contracts 1.10.0, 1.11.0)', () => {
    release('2026-12');
    const manifest = JSON.parse(readFileSync(join(dist, 'data/2026-12/manifest.json'), 'utf8')) as {
      files: { path: string; kind: string; schema: string; sha256: string; bytes: number }[];
    };
    const tradeShard = JSON.stringify({ release_id: '2026-12', synthetic: false, rows: [] });
    const tradeIndex = JSON.stringify({ release_id: '2026-12', synthetic: false, files: [] });
    for (const [path, body, kind, schema] of [
      ['trade/15/fao-59/2020-2029.json', tradeShard, 'shard', 'trade-shard'],
      ['index/trade/15.json', tradeIndex, 'index', 'trade-index'],
      ['index/trade/15-regions.json', JSON.stringify({ release_id: '2026-12', synthetic: false, flows: [] }), 'index', 'trade-regions'],
    ] as const) {
      put(`data/2026-12/${path}`, body);
      manifest.files.push({ path, kind, schema, sha256: sha(body), bytes: Buffer.byteLength(body) });
    }
    const body = JSON.stringify(manifest);
    put('data/2026-12/manifest.json', body);
    const pointer = JSON.parse(readFileSync(join(dist, 'data/current.json'), 'utf8')) as Record<string, unknown>;
    put('data/current.json', JSON.stringify({ ...pointer, manifest_sha256: sha(body) }));
    expect(run().err).toBe('');
    put('data/2026-12/trade/15/fao-59/2020-2029.json', '{"rows":[[1]]}');
    put('data/2026-12/trade/15/notes.txt', 'x');
    const r = run();
    expect(r.status).toBe(1);
    expect(r.err).toContain('data/2026-12/trade/15/fao-59/2020-2029.json: hash or size differs');
    expect(r.err).toContain('data/2026-12/trade/15/notes.txt');
  });

  it('exits 2 without a build', () => {
    rmSync(join(dist, 'index.html'));
    expect(run().status).toBe(2);
  });
});
