// Dev-only data serving: the path guard keeps requests inside releases/ (R-REL-05, R-SEC).
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { devData, resolveDataPath } from '../../scripts/vite/dev-data';

let base: string;
let root: string;
let hasSymlink = false;

beforeAll(() => {
  base = mkdtempSync(join(tmpdir(), 'agrinexus-devdata-'));
  root = join(base, 'releases');
  mkdirSync(join(root, 'fixture-0001', 'shards', 's.a'), { recursive: true });
  writeFileSync(join(root, 'current.json'), '{}');
  writeFileSync(join(root, 'fixture-0001', 'manifest.json'), '{}');
  writeFileSync(join(root, 'fixture-0001', 'shards', 's.a', '2020-2029.json'), '{}');
  writeFileSync(join(base, 'secret.json'), '{}');
  writeFileSync(join(root, 'notes.txt'), 'x');
  try {
    symlinkSync(join(base, 'secret.json'), join(root, 'link.json'));
    hasSymlink = true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EPERM') throw err;
  }
});

afterAll(() => rmSync(base, { recursive: true, force: true }));

describe('dev data serving', () => {
  it('serves JSON files inside releases/', () => {
    expect(resolveDataPath(root, '/current.json')).toBe(join(root, 'current.json'));
    expect(resolveDataPath(root, '/fixture-0001/shards/s.a/2020-2029.json?t=1')).toBe(
      join(root, 'fixture-0001', 'shards', 's.a', '2020-2029.json'),
    );
  });

  it.each([
    '/../secret.json',
    '/%2e%2e/secret.json',
    '/fixture-0001/../../secret.json',
    '/notes.txt',
    '/missing.json',
    '/.staging-x/manifest.json',
    '/',
  ])('refuses %s', (url) => {
    expect(resolveDataPath(root, url)).toBeNull();
  });

  it('refuses /link.json (symlink outside releases/)', (ctx) => {
    if (!hasSymlink) ctx.skip();
    expect(resolveDataPath(root, '/link.json')).toBeNull();
  });

  it('applies to the dev server only, never to builds', () => {
    expect(devData(root, '/').apply).toBe('serve');
  });
});
