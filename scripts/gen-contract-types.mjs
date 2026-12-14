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
  DomainInventory: 'domain-inventory.schema.json',
  Geometry: 'geometry.schema.json',
  ReleaseManifest: 'release-manifest.schema.json',
  ValidationReport: 'release-manifest.schema.json#/$defs/ValidationReport',
  ReleasePointer: 'release-manifest.schema.json#/$defs/ReleasePointer',
  SeriesIndex: 'release-manifest.schema.json#/$defs/SeriesIndex',
  LatestIndex: 'release-manifest.schema.json#/$defs/LatestIndex',
  TradeIndex: 'release-manifest.schema.json#/$defs/TradeIndex',
  TradeRegions: 'release-manifest.schema.json#/$defs/TradeRegions',
  Shard: 'shard.schema.json',
  AreaLatest: 'shard.schema.json#/$defs/AreaLatest',
  TradeShard: 'shard.schema.json#/$defs/TradeShard',
};

const files = readdirSync(SCHEMA_DIR).filter((f) => f.endsWith('.schema.json'));
const missing = Object.values(ENTITIES).filter((f) => !files.includes(f.split('#')[0]));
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

const compiled = await compile(root, 'AgriNexusContracts', {
  bannerComment: banner,
  cwd: SCHEMA_DIR,
  additionalProperties: false,
  unreachableDefinitions: false,
  strictIndexSignatures: true,
  format: true,
  // Relative $refs resolve to files under schemas/; HTTP resolution is disabled.
  $refOptions: { resolve: { http: false } },
});

// json-schema-to-typescript cannot read draft 2020-12 `prefixItems` tuples, so shard rows come out as
// `never[][]`. Since `AreaLatest` (1.9.0) reuses the shard's row form, the generator names the row and
// bound-qualifier types once (`Rows`, `BoundQualifiers`); substitute the tuples that shard.schema.json
// defines, column for column.
const ROWS_UNTYPED = 'export type Rows = never[][];';
const ROWS_TUPLE = `export type Rows = [
  GeoId,
  PeriodId,
  string | null,
  number | null,
  ObservationStatus,
  Comparator | null,
  number | null,
  Flag[],
  number | null,
  number | null,
  UncertaintyType | null,
  number | null,
  { [k: string]: string },
  SourceReleaseId,
  string | null,
  string | null,
][];`;
// The censored-bound entries added in 1.5.0: [row index, side, comparator, bound].
const BOUNDS_UNTYPED = 'export type BoundQualifiers = never[][];';
const BOUNDS_TUPLE = "export type BoundQualifiers = [number, 'lower' | 'upper', Comparator, number][];";
// Row notes (1.10.0): [row index, note].
const NOTES_UNTYPED = 'export type Notes = never[][];';
const NOTES_TUPLE = 'export type Notes = [number, string][];';
// Bilateral trade rows (1.10.0), column for column as in TradeShard.columns.
const TRADE_ROWS_UNTYPED = 'export type TradeRows = never[][];';
const TRADE_ROWS_TUPLE = `export type TradeRows = [
  GeoId,
  string,
  PeriodId,
  string,
  'import' | 'export',
  'quantity' | 'value',
  string,
  string | null,
  number | null,
  ObservationStatus,
  Comparator | null,
  number | null,
  Flag[],
][];`;
for (const [untyped, what] of [
  [ROWS_UNTYPED, 'Rows'],
  [BOUNDS_UNTYPED, 'BoundQualifiers'],
  [NOTES_UNTYPED, 'Notes'],
  [TRADE_ROWS_UNTYPED, 'TradeRows'],
]) {
  if (compiled.split(untyped).length !== 2) {
    throw new Error(`${what}: expected exactly one untyped alias to replace; update gen-contract-types.mjs`);
  }
}
const ts = compiled
  .replace(ROWS_UNTYPED, ROWS_TUPLE)
  .replace(BOUNDS_UNTYPED, BOUNDS_TUPLE)
  .replace(NOTES_UNTYPED, NOTES_TUPLE)
  .replace(TRADE_ROWS_UNTYPED, TRADE_ROWS_TUPLE);

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(OUT, 'utf8');
  } catch {
    // treated as stale below
  }
  if (current.replace(/\r\n/g, '\n') !== ts.replace(/\r\n/g, '\n')) {
    console.error(`${OUT} is stale. Run \`npm run schemas:types\`.`);
    process.exit(1);
  }
  console.log(`${OUT} is up to date.`);
} else {
  writeFileSync(OUT, ts);
  console.log(`Wrote ${OUT}`);
}
