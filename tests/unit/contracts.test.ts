// Every schema accepts its valid fixtures and rejects its invalid ones (R-DATA-05, R-DATA-10).
// The Python suite (pipeline/tests/test_contracts.py) runs the same fixtures with jsonschema.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';

const schemaDir = 'schemas';
const fixtureDir = join('fixtures', 'contracts');
const BASE = 'https://bakodramane.github.io/AgriNexus_FAOSTAT/schemas/v1/';

interface Fixture {
  synthetic: boolean;
  schema: string;
  description: string;
  instance: unknown;
}

const ajv = new Ajv2020({ strict: true, allErrors: true, allowUnionTypes: true });
addFormats(ajv);
const schemaFiles = readdirSync(schemaDir).filter((f) => f.endsWith('.schema.json'));
for (const file of schemaFiles) ajv.addSchema(JSON.parse(readFileSync(join(schemaDir, file), 'utf8')));

const entitySchemas = schemaFiles.filter((f) => f !== 'common.schema.json').map((f) => f.replace('.schema.json', ''));

function load(kind: 'valid' | 'invalid'): [string, Fixture][] {
  const dir = join(fixtureDir, kind);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f, JSON.parse(readFileSync(join(dir, f), 'utf8')) as Fixture]);
}

function validate(fixture: Fixture) {
  const check = ajv.getSchema(`${BASE}${fixture.schema}.schema.json`);
  if (!check) throw new Error(`Unknown schema ${fixture.schema}`);
  const ok = check(fixture.instance);
  return { ok, errors: check.errors ?? [] };
}

const valid = load('valid');
const invalid = load('invalid');

describe('data contracts', () => {
  it('covers the eight R-DATA-05 entities', () => {
    expect(entitySchemas.sort()).toEqual(
      [
        'derived-indicator',
        'geography',
        'geometry',
        'observation',
        'period',
        'series',
        'source-release',
        'trade-observation',
      ].sort(),
    );
  });

  it('has a valid and an invalid fixture for every entity schema', () => {
    for (const name of entitySchemas) {
      expect(valid.some(([, f]) => f.schema === name), `valid fixture for ${name}`).toBe(true);
      expect(invalid.some(([, f]) => f.schema === name), `invalid fixture for ${name}`).toBe(true);
    }
  });

  it('labels every fixture synthetic and names its schema in the file name', () => {
    for (const [file, f] of [...valid, ...invalid]) {
      expect(f.synthetic, file).toBe(true);
      expect(file.startsWith(`${f.schema}--`), file).toBe(true);
    }
  });

  it.each(valid)('accepts %s', (_file, fixture) => {
    const { ok, errors } = validate(fixture);
    expect(errors).toEqual([]);
    expect(ok).toBe(true);
  });

  it.each(invalid)('rejects %s', (_file, fixture) => {
    expect(validate(fixture).ok).toBe(false);
  });

  it('keeps the generated TypeScript types in step with the schemas', () => {
    const result = spawnSync(process.execPath, ['scripts/gen-contract-types.mjs', '--check'], { encoding: 'utf8' });
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });
});
