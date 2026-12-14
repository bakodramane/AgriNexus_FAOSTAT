// Automated recipe test runner (M5-08; R-FAO-03, P-BU-01).
// Runs Python, R (when Rscript is installed, or required via AGRINEXUS_REQUIRE_R=1 in CI), and
// TypeScript recipes strictly offline against synthetic fixtures and compares outputs against
// recipes/*/expected/*.json. Zero external network calls, zero secrets.
import { execFile, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const REPO = resolve('.');
const RELEASES_DIR = resolve(process.env.AGRINEXUS_RECIPE_RELEASES_DIR ?? 'releases');
const REQUIRE_R = process.env.AGRINEXUS_REQUIRE_R === '1';

function run(cmd, args, label) {
  const res = spawnSync(cmd, args, { cwd: REPO, encoding: 'utf8' });
  if (res.error) throw new Error(`${label}: failed to spawn ${cmd}: ${res.error.message}`);
  if (res.status !== 0) {
    throw new Error(`${label}: exited ${res.status}\nSTDOUT:\n${res.stdout}\nSTDERR:\n${res.stderr}`);
  }
  return res.stdout;
}

async function runAsync(cmd, args, label) {
  try {
    const { stdout } = await execFileAsync(cmd, args, { cwd: REPO, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
    return stdout;
  } catch (err) {
    const e = err;
    throw new Error(`${label}: failed\nSTDOUT:\n${e.stdout ?? ''}\nSTDERR:\n${e.stderr ?? e.message}`, {
      cause: err,
    });
  }
}

function assertMatchesExpected(label, actualStdout, expectedPath) {
  const actual = JSON.parse(actualStdout);
  const expected = JSON.parse(readFileSync(expectedPath, 'utf8'));
  const aStr = JSON.stringify(actual, null, 2);
  const eStr = JSON.stringify(expected, null, 2);
  if (aStr !== eStr) {
    throw new Error(`${label}: output differs from ${expectedPath}\n--- EXPECTED ---\n${eStr}\n--- ACTUAL ---\n${aStr}`);
  }
  if (actual.synthetic !== true) {
    throw new Error(`${label}: fixture recipe output must be labelled synthetic: true`);
  }
}

function buildDeterministicFixtureZip(outZip) {
  // Fixed timestamps, POSIX metadata, CRLF CSV bytes, and ZIP_STORED produce byte-identical ZIPs
  // across Windows, macOS, and Linux regardless of host zlib or Git checkout EOL settings.
  const py = [
    'import pathlib, zipfile, sys',
    'src = pathlib.Path("fixtures/faostat/QCL")',
    'out = pathlib.Path(sys.argv[1])',
    'with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_STORED) as zf:',
    '    for p in sorted(src.glob("*.csv")):',
    '        zi = zipfile.ZipInfo(p.name, date_time=(1980, 1, 1, 0, 0, 0))',
    '        zi.create_system = 3',
    '        zi.external_attr = 0o644 << 16',
    '        zi.compress_type = zipfile.ZIP_STORED',
    '        data = p.read_bytes().replace(b"\\r\\n", b"\\n").replace(b"\\n", b"\\r\\n")',
    '        zf.writestr(zi, data)',
  ].join('\n');
  run('uv', ['run', '--project', 'recipes/python', 'python', '-c', py, outZip], 'build-fixture-zip');
}

async function serveDir(dir) {
  const root = resolve(dir);
  const server = createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
    const rel = decodeURIComponent(pathname.replace(/^\//, ''));
    const file = resolve(root, rel);
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const addr = server.address();
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

function hasRscript() {
  const probe = spawnSync('Rscript', ['--version'], { encoding: 'utf8' });
  return !probe.error && probe.status === 0;
}

const tmp = mkdtempSync(join(tmpdir(), 'agrinexus-recipes-'));
try {
  const fixtureZip = join(tmp, 'Production_Crops_Livestock_E_All_Data_(Normalized).zip');
  buildDeterministicFixtureZip(fixtureZip);

  // 1. Python recipe
  const pyOut = run(
    'uv',
    [
      'run',
      '--project',
      'recipes/python',
      'python',
      'recipes/python/faostat_bulk_check.py',
      '--catalogue',
      'fixtures/faostat/catalogue.json',
      '--domain',
      'QCL',
      '--zip',
      fixtureZip,
      '--synthetic',
    ],
    'recipe:python',
  );
  assertMatchesExpected('recipe:python', pyOut, resolve('recipes/python/expected/qcl-fixture-summary.json'));
  console.log('PASS  recipes/python (matches expected/qcl-fixture-summary.json)');

  // 2. R recipe
  if (hasRscript()) {
    const rOut = run(
      'Rscript',
      [
        'recipes/r/faostat_summary.R',
        '--catalogue',
        'fixtures/faostat/catalogue.json',
        '--domain',
        'QCL',
        '--zip',
        fixtureZip,
        '--synthetic',
      ],
      'recipe:r',
    );
    assertMatchesExpected('recipe:r', rOut, resolve('recipes/r/expected/qcl-fixture-summary.json'));
    console.log('PASS  recipes/r (matches expected/qcl-fixture-summary.json)');
  } else if (REQUIRE_R) {
    throw new Error('recipe:r: Rscript is required when AGRINEXUS_REQUIRE_R=1 but was not found on PATH');
  } else {
    console.log('SKIP  recipes/r (Rscript not installed on this host; required and tested in CI with AGRINEXUS_REQUIRE_R=1)');
  }

  // 3. TypeScript recipe (served over loopback HTTP from fixture-0001)
  if (!existsSync(join(RELEASES_DIR, 'current.json'))) {
    throw new Error(
      `recipe:typescript: ${join(RELEASES_DIR, 'current.json')} not found — run \`uv run --project pipeline agrinexus release --fixtures\` first.`,
    );
  }
  const { server, baseUrl } = await serveDir(RELEASES_DIR);
  try {
    const tsOut = await runAsync(
      process.execPath,
      [
        'recipes/typescript/read_release_shard.ts',
        '--base-url',
        baseUrl,
        '--series',
        'faostat.fs.210041.6121',
      ],
      'recipe:typescript',
    );
    assertMatchesExpected('recipe:typescript', tsOut, resolve('recipes/typescript/expected/fs-fixture-observations.json'));
    console.log('PASS  recipes/typescript (matches expected/fs-fixture-observations.json over loopback HTTP)');
  } finally {
    server.close();
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
