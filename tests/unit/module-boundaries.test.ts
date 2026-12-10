// Proves the ESLint module-boundary rules fire on planted bad imports (M1-01 exit, R-ARCH-02).
// The linted sources are virtual (lintText); only import targets need to exist on disk, so the
// test creates two temporary probe modules under src/features and removes them afterwards.
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ESLint } from 'eslint';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = process.cwd();
const created: string[] = [];
const probeName = '__boundary_probe__';

function plant(feature: string): void {
  const featuresDir = join(root, 'src', 'features');
  const dir = join(featuresDir, feature);
  // Record the topmost directory this test creates, so cleanup leaves the tree as it was.
  if (!existsSync(featuresDir)) created.push(featuresDir);
  else if (!existsSync(dir)) created.push(dir);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${probeName}.ts`);
  writeFileSync(file, 'export const probe = 1;\n');
  created.push(file);
}

const eslint = new ESLint({ cwd: root });

async function ruleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: join(root, filePath) });
  return (result?.messages ?? []).map((m) => m.ruleId ?? `fatal: ${m.message}`);
}

beforeAll(() => {
  plant('agriculture');
  plant('trade');
});

afterAll(() => {
  for (const p of created.reverse()) rmSync(p, { recursive: true, force: true });
});

describe('module boundaries', () => {
  it('forbids React in src/core', async () => {
    const ids = await ruleIds("import { useState } from 'react';\nexport const x = useState;\n", 'src/core/probe.ts');
    expect(ids).toContain('no-restricted-imports');
  });

  it('forbids browser globals in src/core', async () => {
    const ids = await ruleIds('export const w = window.innerWidth;\n', 'src/core/probe.ts');
    expect(ids).toContain('no-restricted-globals');
  });

  it('forbids src/core importing the app shell', async () => {
    const ids = await ruleIds("export { App } from '@/app/App';\n", 'src/core/probe.ts');
    expect(ids).toContain('import-x/no-restricted-paths');
  });

  it('forbids a lower layer (src/data) importing a feature', async () => {
    const ids = await ruleIds(`export { probe } from '@/features/trade/${probeName}';\n`, 'src/data/probe.ts');
    expect(ids).toContain('import-x/no-restricted-paths');
  });

  it('forbids one feature importing another, by alias and by relative path', async () => {
    const byAlias = await ruleIds(
      `export { probe } from '@/features/agriculture/${probeName}';\n`,
      'src/features/trade/probe.ts',
    );
    const byRelative = await ruleIds(
      `export { probe } from '../agriculture/${probeName}';\n`,
      'src/features/trade/probe.ts',
    );
    expect(byAlias).toContain('import-x/no-restricted-paths');
    expect(byRelative).toContain('import-x/no-restricted-paths');
  });

  it('allows a feature to import its own modules (control)', async () => {
    const ids = await ruleIds(`export { probe } from './${probeName}';\n`, 'src/features/trade/other.ts');
    expect(ids).toEqual([]);
  });
});
