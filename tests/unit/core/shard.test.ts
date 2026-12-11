// expandShardRow: inverse of the pipeline's shard_rows, with the value rules the tuple form cannot express.
import { describe, expect, it } from 'vitest';
import { boundQualifiersByRow, expandShardRow, notesByRow, SHARD_COLUMNS, ShardRowError } from '@/core';
import notedShard from '../../../fixtures/contracts/valid/shard--with-note.json';
import shardFixture from '../../../fixtures/contracts/valid/shard--decade.json';
import censoredBoundShard from '../../../fixtures/contracts/valid/shard--censored-bound.json';

const base = (): unknown[] => [
  'm49:854', '2024', '5', 5, 'observed', null, null, ['A'], null, null, null, null, {}, 'faostat:QCL:x', 'QCL:1', null,
];
const withCells = (cells: Record<number, unknown>) => {
  const r = base();
  for (const [i, v] of Object.entries(cells)) r[Number(i)] = v;
  return r;
};

describe('expandShardRow', () => {
  it('expands the contract fixture rows', () => {
    const [estimated, missing] = shardFixture.instance.rows.map((r) => expandShardRow('faostat.qcl.56.5510', r));
    expect(estimated).toMatchObject({ geo_id: 'm49:854', numeric_value: 1100, status: 'estimated', qualifier: null, uncertainty: null });
    expect(missing).toMatchObject({ status: 'missing', numeric_value: null, raw_value: null, flags: ['M'] });
  });

  it('keeps a true zero and a censored value as published', () => {
    expect(expandShardRow('s.x', withCells({ 2: '0', 3: 0 })).numeric_value).toBe(0);
    const c = expandShardRow('s.x', withCells({ 2: '<2.5', 3: null, 4: 'censored', 5: '<', 6: 2.5 }));
    expect(c).toMatchObject({ raw_value: '<2.5', numeric_value: null, qualifier: { comparator: '<', bound: 2.5 } });
  });

  it('expands uncertainty', () => {
    const o = expandShardRow('s.x', withCells({ 8: 4, 9: 6, 10: 'confidence_interval', 11: 0.95 }));
    expect(o).toMatchObject({ lower_bound: 4, upper_bound: 6, uncertainty: { type: 'confidence_interval', level: 0.95 } });
  });

  it.each([
    ['missing carrying zero', { 2: null, 3: 0, 4: 'missing' }],
    ['suppressed carrying a number', { 3: 3, 4: 'suppressed' }],
    ['observed without a number', { 3: null }],
    ['a numeric string', { 3: '5' }],
    ['a non-finite number', { 3: Number.POSITIVE_INFINITY }],
    ['an unknown status', { 4: 'zero' }],
    ['censored without a qualifier', { 2: '<1', 3: null, 4: 'censored' }],
    ['a qualifier on an observed value', { 5: '<', 6: 1 }],
    ['flags that are not strings', { 7: [1] }],
    ['dimensions that are not an object', { 12: [] }],
    ['no source release', { 13: null }],
  ])('rejects %s', (_name, cells) => {
    expect(() => expandShardRow('s.x', withCells(cells))).toThrow(ShardRowError);
  });

  it('rejects a row of the wrong length', () => {
    expect(() => expandShardRow('s.x', base().slice(0, SHARD_COLUMNS.length - 1))).toThrow(ShardRowError);
  });
});

// M2-04, contracts 1.5.0: a bound never appears without its type, and a censored bound (<0.5) keeps its
// qualifier instead of a number. Cases follow pipeline/tests/test_bounds.py.
describe('bounds', () => {
  const ci = { 10: 'confidence_interval', 11: null };
  const lessThanHalf = { comparator: '<' as const, bound: 0.5 };

  it('expands the censored-bound contract fixture', () => {
    const { rows, bound_qualifiers: entries } = censoredBoundShard.instance;
    const quals = boundQualifiersByRow(entries, rows.length);
    const [o] = rows.map((r, i) => expandShardRow('s.x', r, quals.get(i) ?? null));
    expect(o).toMatchObject({
      lower_bound: null,
      upper_bound: 1.4,
      uncertainty: { type: 'confidence_interval', level: null },
      bound_qualifiers: { lower: lessThanHalf, upper: null },
    });
  });

  it('leaves bound_qualifiers out when no bound is censored', () => {
    const o = expandShardRow('s.x', withCells({ 8: 4, 9: 6, ...ci }));
    expect(o).not.toHaveProperty('bound_qualifiers');
    expect(o.uncertainty).toEqual({ type: 'confidence_interval', level: null });
  });

  it.each([
    ['a bound without a type', { 8: 4, 9: 6 }, null],
    ['one bound without a type', { 9: 6 }, null],
    ['a censored bound without a type', { 9: 6 }, { lower: lessThanHalf, upper: null }],
    ['a type without bounds', ci, null],
    ['a null side without a qualifier', { 9: 6, ...ci }, null],
    ['a number and a qualifier on one side', { 8: 0.4, 9: 6, ...ci }, { lower: lessThanHalf, upper: null }],
    ['lower above upper', { 8: 7, 9: 6, ...ci }, null],
    ['an unknown uncertainty type', { 8: 4, 9: 6, 10: 'ci95' }, null],
  ])('rejects %s', (_name, cells, quals) => {
    expect(() => expandShardRow('s.x', withCells(cells), quals)).toThrow(ShardRowError);
  });

  it.each([
    ['not a list', {}],
    ['a short entry', [[0, 'lower', '<']]],
    ['an index outside the rows', [[3, 'lower', '<', 0.5]]],
    ['an unknown side', [[0, 'middle', '<', 0.5]]],
    ['an unknown comparator', [[0, 'lower', '~', 0.5]]],
    ['a side given twice', [[0, 'lower', '<', 0.5], [0, 'lower', '<', 0.1]]],
  ])('rejects bound_qualifiers with %s', (_name, entries) => {
    expect(() => boundQualifiersByRow(entries, 1)).toThrow(ShardRowError);
  });
});

describe('notes (contracts 1.10.0)', () => {
  it('keeps the source row note on its row only', () => {
    const notes = notesByRow(notedShard.instance.notes, notedShard.instance.rows.length);
    const [first, second] = notedShard.instance.rows.map((r, i) =>
      expandShardRow('faostat.qcl.56.5510', r, null, notes.get(i) ?? null),
    );
    expect(first?.source_note).toBe('Estimated data using trading partners database');
    expect(second).not.toHaveProperty('source_note');
  });

  it('rejects malformed notes', () => {
    expect(() => notesByRow([[5, 'x']], 2)).toThrow(ShardRowError);
    expect(() => notesByRow([[0, '']], 2)).toThrow(ShardRowError);
    expect(() => notesByRow([[0, 'a'], [0, 'b']], 2)).toThrow(ShardRowError);
    expect(() => notesByRow('x', 2)).toThrow(ShardRowError);
    expect(notesByRow(undefined, 2).size).toBe(0);
  });
});
