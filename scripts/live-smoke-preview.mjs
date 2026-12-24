// Live smoke test against a local preview of a Pages build that carries the synthetic fixture release (D-156,
// ADR 0009). CI runs this in the e2e job so that a UI change which breaks tests/e2e/live-smoke.spec.ts is caught
// before it merges. It reads and writes only under node_modules/.cache/ and listens on 127.0.0.1 only.
//
//   node scripts/live-smoke-preview.mjs        (npm run e2e:live:preview)
//
// 1. Build the app with the GitHub Pages base (/AgriNexus_FAOSTAT/) into node_modules/.cache/agrinexus-e2e/live-preview,
//    which is not dist/ and never reaches a release: the fixture data copied in is synthetic and check:dist would refuse it.
// 2. Copy the fixture release (built by the e2e global setup, or here if it is missing) to <outDir>/data/.
// 3. Serve it with `vite preview` on a fixed port, wait until it answers, run `npm run e2e:live` against it with
//    AGRINEXUS_EXPECT_RELEASE unset (the spec then skips only its real-release assertions), and stop the preview.
// The deploy workflow does not use this: it runs the same spec strictly against the live site.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const PORT = 4175;
const BASE = '/AgriNexus_FAOSTAT/';
const CACHE = resolve('node_modules/.cache/agrinexus-e2e');
const RELEASES = resolve(CACHE, 'releases');
const OUT = resolve(CACHE, 'live-preview');
const URL_ROOT = `http://127.0.0.1:${PORT}${BASE}`;
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function run(command, args, env = {}) {
  const r = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error(`${command} ${args.join(' ')} exited with ${r.status ?? r.signal}`);
}

async function waitFor(url, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not listening yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`${url} did not answer within ${ms / 1000} s`);
}

let preview;
let code = 1;
try {
  if (!existsSync(resolve(RELEASES, 'current.json'))) {
    rmSync(RELEASES, { recursive: true, force: true });
    mkdirSync(RELEASES, { recursive: true });
    run('uv', ['run', '--project', 'pipeline', 'agrinexus', 'release', '--fixtures', '--out', RELEASES]);
  }
  run(npx, ['vite', 'build', '--outDir', OUT, '--emptyOutDir'], { AGRINEXUS_BASE: BASE });
  cpSync(RELEASES, resolve(OUT, 'data'), { recursive: true });
  preview = spawn(npx, ['vite', 'preview', '--outDir', OUT, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
    stdio: 'ignore',
    env: { ...process.env, AGRINEXUS_BASE: BASE },
  });
  await waitFor(URL_ROOT, 60_000);
  const env = { ...process.env, AGRINEXUS_LIVE_URL: URL_ROOT };
  delete env.AGRINEXUS_EXPECT_RELEASE;
  const r = spawnSync(npx, ['playwright', 'test', '--config', 'playwright.live.config.ts'], { stdio: 'inherit', env });
  code = r.status ?? 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
} finally {
  preview?.kill();
}
process.exit(code);
