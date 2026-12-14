# TypeScript recipe: load and hash-verify an AgriNexus release shard

Standalone, credentials-free Node 24 TypeScript recipe demonstrating how to:

1. Read `current.json` from a public AgriNexus release URL or local release directory.
2. Read `entry.json` (or `manifest.json`) and verify its SHA-256 checksum against the pointer pin.
3. Read `index/series/<series_id>.json` and the newest decade shard JSON, verifying both SHA-256 and byte size at every step.
4. Print sample observations with native period, flags, and `source_release_id`, preserving missing values as `null` (`status: "missing"`) and censored values (such as `<2.5`) verbatim as text (`numeric_value: null`).

This recipe does **not** import AgriNexus code and requires zero third-party npm packages (Node 24 executes TypeScript directly).

## Pinned toolchain

- Node `24` (`package.json` `engines.node: ">=24 <25"`)
- Node built-in modules only (zero external dependencies)

## Run in CI (synthetic fixture release served locally over HTTP)

```bash
npm run recipes:test
```

Expected synthetic output: [`expected/fs-fixture-observations.json`](expected/fs-fixture-observations.json) (labelled `"synthetic": true`; not real FAOSTAT statistics).

## Run manually against a local or published AgriNexus release

Against a local release directory (containing `current.json` and `<release_id>/`):

```bash
node recipes/typescript/read_release_shard.ts --releases-dir releases --series faostat.fs.210041.6121
```

Against a static HTTP endpoint serving `/data/`:

```bash
node recipes/typescript/read_release_shard.ts --base-url https://example.org/data --series faostat.fs.210041.6121
```

See also the French version: [`README.fr.md`](README.fr.md).
