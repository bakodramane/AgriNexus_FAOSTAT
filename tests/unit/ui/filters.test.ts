import { describe, expect, it } from 'vitest';
import { activeFilterCount } from '@/ui/indicator/filters';

const view = { changeFrom: null, scale: null, mapMode: 'choropleth' } as const;
const DEFAULT = 'faostat.qcl.56.5510';
const OTHER = 'faostat.qcl.56.5412';
const defaults = { scale: 'fixed', series: DEFAULT } as const;

describe('activeFilterCount (UX-10)', () => {
  it('is zero for a page opened with no link parameters, and for one that names the default series', () => {
    expect(activeFilterCount(view, DEFAULT, defaults)).toBe(0);
  });
  it('counts one filter that differs from its default', () => {
    expect(activeFilterCount(view, OTHER, defaults)).toBe(1);
    expect(activeFilterCount({ ...view, mapMode: 'symbols' }, DEFAULT, defaults)).toBe(1);
  });
  it('does not count a scale that equals the page default', () => {
    expect(activeFilterCount({ ...view, scale: 'fixed' }, DEFAULT, defaults)).toBe(0);
    expect(activeFilterCount({ ...view, scale: 'quantile' }, DEFAULT, defaults)).toBe(1);
    expect(activeFilterCount({ ...view, scale: 'quantile' }, DEFAULT, { ...defaults, scale: 'quantile' })).toBe(0);
  });
  it('counts several filters, the change view once', () => {
    expect(activeFilterCount({ changeFrom: '2015', scale: 'quantile', mapMode: 'symbols' }, OTHER, defaults)).toBe(4);
    expect(activeFilterCount({ ...view, changeFrom: '2015' }, OTHER, defaults)).toBe(2);
  });
  it('does not count the series where the module has no default', () => {
    expect(activeFilterCount(view, OTHER, { scale: 'fixed', series: null })).toBe(0);
  });
});
