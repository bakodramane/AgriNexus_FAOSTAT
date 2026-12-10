// Generates src/core/contracts/types.generated.ts from schemas/*.schema.json (R-DATA-05).
// Usage: node scripts/gen-contract-types.mjs          write the file
//        node scripts/gen-contract-types.mjs --check  exit 1 if the file is stale
// Relative $refs resolve to local files under schemas/; nothing is fetched over the network.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { compile } from 'json-schema-to-typescript';

const SCHEMA_DIR = 'schemas';
const BASE = 'https://bakodramane.github.io/AgriNexus_FAOSTAT/schemas/v1/';
const OUT = 'src/core/contracts/types.generated.ts';

const ENTITIES = {
  SourceRelease: 'source-release.schema.json',
  Geography: 'geography.schema.json',
  Period: 'period.schema.json',
  Series: 'series.schema.json',
  Observation: 'observation.schema.json',
  TradeObservation: 'trade-observation.schema.json',
  DerivedIndicator: 'derived-indicator.schema.json',
  Geometry: 'geometry.schema.json',
};

const files = readdirSync(SCHEMA_DIR).filter((f) => f.endsWith('.schema.json'));
const missing = Object.values(ENTITIES).filter((f) => !files.includes(f));
if (missing.length) throw new Error(`Missing schemas: ${missing.join(', ')}`);

const root = {
  $id: `${BASE}index.json`,
  title: 'AgriNexusContracts',
  type: 'object',
  properties: Object.fromEntries(Object.entries(ENTITIES).map(([name, file]) => [name, { $ref: file }])),
  additionalProperties: false,
};

const banner = [
  '// GENERATED FILE: do not edit. Source: schemas/*.schema.json.',
  '// Regenerate with `npm run schemas:types`; `npm test` fails if this file is stale.',
].join('\n');

const ts = await compile(root, 'AgriNexusContracts', {
  bannerComment: banner,
  cwd: SCHEMA_DIR,
  additionalProperties: false,
  unreachableDefinitions: false,
  strictIndexSignatures: true,
  format: true,
  // Relative $refs resolve to files under schemas/; HTTP resolution is disabled.
  $refOptions: { resolve: { http: false } },
});

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(OUT, 'utf8');
  } catch {
    // treated as stale below
  }
  if (current !== ts) {
    console.error(`${OUT} is stale. Run \`npm run schemas:types\`.`);
    process.exit(1);
  }
  console.log(`${OUT} is up to date.`);
} else {
  writeFileSync(OUT, ts);
  console.log(`Wrote ${OUT}`);
}
