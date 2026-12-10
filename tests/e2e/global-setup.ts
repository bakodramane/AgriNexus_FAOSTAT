// Build the synthetic fixture release with the real pipeline before the e2e run, so the browser
// loads exactly what `agrinexus release --fixtures` writes (R-REL-05: never part of a build).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { E2E_RELEASES } from './data';

export default function globalSetup() {
  rmSync(E2E_RELEASES, { recursive: true, force: true });
  mkdirSync(E2E_RELEASES, { recursive: true });
  execFileSync('uv', ['run', '--project', 'pipeline', 'agrinexus', 'release', '--fixtures', '--out', E2E_RELEASES], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
