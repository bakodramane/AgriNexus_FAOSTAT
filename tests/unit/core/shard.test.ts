// expandShardRow: inverse of the pipeline's shard_rows, with the value rules the tuple form cannot express.
import { describe, expect, it } from 'vitest';
import { expandShardRow, SHARD_COLUMNS, ShardRowError } from '@/core';
import shardFixture from '../../../fixtures/contracts/valid/shard--decade.json';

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
