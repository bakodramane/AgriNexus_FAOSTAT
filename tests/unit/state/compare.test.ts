// The comparison set (R-UX-02, P-AG-08) and module switches (R-UX-03).
import { describe, expect, it } from 'vitest';
import { addToCompare, comparePicks, DEFAULT_VIEW, parseHash, removeFromCompare, serialiseHash, switchModule, type ViewState } from '@/core';

const view = (patch: Partial<ViewState> = {}): ViewState => ({ ...DEFAULT_VIEW, compare: [], ...patch });

describe('comparison set (P-AG-08)', () => {
  it('the first pick is the selected area; the second makes the set', () => {
    const one = addToCompare(view(), 'm49:854');
    expect(one).toEqual({ ok: true, patch: { geography: 'm49:854' } });
    const two = addToCompare(view({ geography: 'm49:854' }), 'm49:384');
    expect(two).toEqual({ ok: true, patch: { compare: ['m49:854', 'm49:384'] } });
  });

  it('refuses a sixth area and an area already in', () => {
    const five = view({ compare: ['m49:1', 'm49:2', 'm49:3', 'm49:4', 'm49:5'] });
    expect(addToCompare(five, 'm49:6')).toEqual({ ok: false, reason: 'full' });
    expect(addToCompare(five, 'm49:3')).toEqual({ ok: false, reason: 'already_in' });
    expect(addToCompare(view({ geography: 'm49:1' }), 'm49:1')).toEqual({ ok: false, reason: 'already_in' });
  });

  it('removing down to one area returns it to the selected area, and to none', () => {
    const two = view({ geography: 'm49:9', compare: ['m49:1', 'm49:2'] });
    expect(removeFromCompare(two, 'm49:1')).toEqual({ compare: [], geography: 'm49:2' });
    expect(removeFromCompare(view({ geography: 'm49:2' }), 'm49:2')).toEqual({ compare: [], geography: null });
    expect(removeFromCompare(view({ compare: ['m49:1', 'm49:2', 'm49:3'] }), 'm49:2')).toEqual({ compare: ['m49:1', 'm49:3'] });
  });

  it('every state a reader can build round-trips through the link', () => {
    let state = view({ module: 'compare' });
    for (const id of ['m49:1', 'm49:2', 'm49:3', 'm49:4', 'm49:5']) {
      const change = addToCompare(state, id);
      if (!change.ok) throw new Error(change.reason);
      state = { ...state, ...change.patch };
      expect(comparePicks(parseHash(serialiseHash(state)).state)).toEqual(comparePicks(state));
    }
    for (const id of ['m49:3', 'm49:1', 'm49:5', 'm49:2', 'm49:4']) {
      state = { ...state, ...removeFromCompare(state, id) };
      expect(comparePicks(parseHash(serialiseHash(state)).state)).toEqual(comparePicks(state));
    }
    expect(comparePicks(state)).toEqual([]);
  });
});

describe('module switch (R-UX-03)', () => {
  const shows = (id: string, m: string) => (m === 'agriculture' ? id.startsWith('faostat.qcl') : m === 'food-security' ? id.startsWith('faostat.fs') : undefined);
  const from = view({ module: 'agriculture', indicator: 'faostat.qcl.56.5510', geography: 'm49:854', compare: ['m49:854', 'm49:384'], period: '2023', changeFrom: '2013', lang: 'fr', mapMode: 'symbols' });

  it('keeps the area, comparison set, period, language, and display settings', () => {
    const { state } = switchModule(from, 'food-security', shows);
    expect(state).toMatchObject({ module: 'food-security', geography: 'm49:854', compare: ['m49:854', 'm49:384'], period: '2023', changeFrom: '2013', lang: 'fr', mapMode: 'symbols' });
  });

  it('resets an indicator the target module does not show, and says so', () => {
    expect(switchModule(from, 'food-security', shows)).toMatchObject({ state: { indicator: null }, reset: ['indicator'] });
  });

  it('keeps an indicator the target shows, or where modules do not apply, or while the release is unknown', () => {
    expect(switchModule(from, 'compare', shows)).toMatchObject({ state: { indicator: 'faostat.qcl.56.5510' }, reset: [] });
    expect(switchModule(from, 'food-security', () => undefined).reset).toEqual([]);
    expect(switchModule(view({ module: 'compare', indicator: 'faostat.fs.1' }), 'food-security', shows).reset).toEqual([]);
  });
});
