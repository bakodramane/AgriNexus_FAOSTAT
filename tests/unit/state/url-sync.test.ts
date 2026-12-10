// Store ↔ location.hash sync in jsdom: canonical rewrite, push vs replace, back and forward.
import { afterEach, describe, expect, it } from 'vitest';
import { createViewStore } from '@/app/store';
import { startUrlSync } from '@/app/url-sync';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

function start(hash: string) {
  window.history.replaceState(null, '', `/${hash}`);
  const store = createViewStore();
  stops.push(startUrlSync(store));
  return store;
}

const popTo = async (go: () => void) => {
  const done = new Promise((r) => window.addEventListener('popstate', r, { once: true }));
  go();
  await done;
};

describe('URL sync (ADR 0003, R-UX-04)', () => {
  it('loads state from the hash and rewrites it in canonical form', () => {
    const store = start('#/trade/m49:854?lang=fr&junk=1');
    expect(store.getState().view.module).toBe('trade');
    expect(store.getState().view.geography).toBe('m49:854');
    expect(store.getState().issues).toEqual([{ key: 'junk', reason: 'unknown_parameter' }]);
    expect(window.location.hash).toBe('#/trade/m49:854?v=1&lang=fr');
  });

  it('committed changes add history entries; camera moves and replace-mode changes do not', () => {
    const store = start('#/overview');
    const before = window.history.length;
    store.getState().update({ module: 'agriculture' });
    expect(window.location.hash).toBe('#/agriculture?v=1');
    expect(window.history.length).toBe(before + 1);

    store.getState().update({ camera: { lon: 1, lat: 2, zoom: 3 } });
    expect(window.location.hash).toBe('#/agriculture?v=1&cam=1,2,3');
    store.getState().update({ lang: 'fr' }, 'replace');
    expect(window.location.hash).toBe('#/agriculture?v=1&lang=fr&cam=1,2,3');
    expect(window.history.length).toBe(before + 1);
  });

  it('back and forward restore committed states', async () => {
    const store = start('#/overview');
    store.getState().update({ module: 'trade' });
    store.getState().update({ module: 'climate', geography: 'm49:854' });

    await popTo(() => window.history.back());
    expect(store.getState().view.module).toBe('trade');
    expect(store.getState().view.geography).toBeNull();

    await popTo(() => window.history.forward());
    expect(store.getState().view).toMatchObject({ module: 'climate', geography: 'm49:854' });
  });

  it('a hand-edited hash reloads the view and reports what it ignored', async () => {
    const store = start('#/overview');
    const changed = new Promise((r) => window.addEventListener('hashchange', r, { once: true }));
    window.location.hash = '#/compare?cmp=m49:1';
    await changed;
    expect(store.getState().view.module).toBe('compare');
    expect(store.getState().issues).toEqual([{ key: 'cmp', reason: 'invalid_value' }]);
    expect(window.location.hash).toBe('#/compare?v=1');
  });

  it('stops listening when stopped', () => {
    const store = createViewStore();
    window.history.replaceState(null, '', '/#/overview');
    const stop = startUrlSync(store);
    stop();
    store.getState().update({ module: 'trade' });
    expect(window.location.hash).toBe('#/overview?v=1');
  });
});
