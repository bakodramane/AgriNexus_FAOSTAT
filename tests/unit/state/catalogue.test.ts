import { describe, expect, it } from 'vitest';
import { DEFAULT_VIEW, releasePinStatus, validateAgainstCatalogue, type ViewState } from '@/core';

const view: ViewState = {
  ...DEFAULT_VIEW,
  geography: 'm49:854',
  partner: 'm49:999',
  compare: ['m49:854', 'm49:466'],
  period: '1850',
  indicator: 'faostat.QCL.15.5510',
  commodity: '0111',
};

describe('validation against a release catalogue (R-UX-04)', () => {
  it('drops identifiers the release does not contain and reports each', () => {
    const { state, issues } = validateAgainstCatalogue(view, {
      geographies: new Set(['m49:854', 'm49:466']),
      periods: new Set(['2023']),
      series: new Set(['faostat.QCL.15.5510']),
      commodities: new Set(['0111']),
    });
    expect(state).toEqual({ ...view, partner: null, period: null });
    expect(issues).toEqual([
      { key: 'pt', reason: 'invalid_value' },
      { key: 'p', reason: 'invalid_value' },
    ]);
  });

  it('a comparison set with any unknown member is cleared, never silently shortened', () => {
    const { state } = validateAgainstCatalogue(view, { geographies: new Set(['m49:854', 'm49:999']) });
    expect(state.compare).toEqual([]);
  });

  it('checks nothing it has no list for', () => {
    expect(validateAgainstCatalogue(view, {})).toEqual({ state: view, issues: [] });
  });

  it('does not mutate its input', () => {
    const copy = structuredClone(view);
    validateAgainstCatalogue(view, { geographies: new Set() });
    expect(view).toEqual(copy);
  });

  it('drops scatter state when either scatter series is unknown in the release', () => {
    const scatterView: ViewState = {
      ...DEFAULT_VIEW,
      module: 'compare',
      scatter: { x: 'faostat.qcl.56.5412', y: 'faostat.unknown.1.2', alignment: 'strict' },
    };
    const { state, issues } = validateAgainstCatalogue(scatterView, { series: new Set(['faostat.qcl.56.5412']) });
    expect(state.scatter).toBeNull();
    expect(issues).toEqual([{ key: 'sy', reason: 'invalid_value' }]);
  });
});

describe('release pin status', () => {
  const published = new Set(['2026.11.0', '2026.12.0']);
  it('distinguishes current, older, unavailable, and unpinned links', () => {
    expect(releasePinStatus('2026.12.0', '2026.12.0', published)).toBe('current');
    expect(releasePinStatus('2026.11.0', '2026.12.0', published)).toBe('older_available');
    expect(releasePinStatus('2025.01.0', '2026.12.0', published)).toBe('unavailable');
    expect(releasePinStatus(null, '2026.12.0', published)).toBe('unpinned');
  });
});
