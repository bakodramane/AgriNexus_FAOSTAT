import { describe, expect, it } from 'vitest';
import fixtureVectors from '../../../fixtures/comparability/climate.json';
import type { Series, SeriesComparison } from '../../../src/core';
import { compareSeries } from '../../../src/core';

interface Vector {
  name: string;
  left: string;
  right: string;
  omitScope?: boolean;
  overrides?: Partial<Series>;
  expected: SeriesComparison;
}

const vectors = fixtureVectors as {
  synthetic: boolean;
  cases: Vector[];
};
const fixtures = import.meta.glob<{ synthetic: boolean; instance: Series }>(
  '../../../fixtures/contracts/valid/series--climate-*.json',
  { eager: true, import: 'default' },
);

function series(name: string): Series {
  const fixture = fixtures[`../../../fixtures/contracts/valid/series--${name}.json`];
  if (!fixture) throw new Error(`Missing series fixture: ${name}`);
  expect(fixture.synthetic).toBe(true);
  return { ...fixture.instance };
}

describe('climate comparability (R-STAT-03, R-CMP-01)', () => {
  it.each(vectors.cases)('$name', ({ left, right, omitScope, overrides, expected }) => {
    expect(vectors.synthetic).toBe(true);
    const a = series(left);
    const b = { ...series(right), ...overrides };
    if (omitScope) {
      delete a.emissions_scope;
      delete b.emissions_scope;
    }
    expect(compareSeries(a, b)).toEqual(expected);
    expect(compareSeries(b, a)).toEqual(expected);
  });
});
