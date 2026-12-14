// The country profile in low-bandwidth mode (P-SH-16): on a release without the latest index (built
// before contracts 1.9.0), a series without a value for the area in its newest shard is held, said so,
// and loaded on request; coverage waits for every series' answer. With the index (ADR 0006), the profile
// reads one small file for the area and no shard, so nothing is held.
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { renderAtHash } from '../render';
import { buildFakeRelease, fakeServer, row } from '../data/fake-release';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

async function profileAt(hash: string, indexed = false) {
  const files = await buildFakeRelease({
    indexed,
    seriesId: 'faostat.qcl.1717.5510', // on the profile's production section
    years: ['2019', '2024'],
    shards: { '2010': [row('m49:854', '2019', '1', 900, 'observed')], '2020': [row('m49:384', '2024', '1', 700, 'observed')] },
  });
  const server = fakeServer(files);
  const requested: string[] = [];
  const r = renderAtHash(<App />, hash, 'en', async (url, init) => {
    requested.push(url);
    return server.fetcher(url, init);
  });
  stops.push(r.stop);
  return {
    requested,
    olderRequested: () => requested.some((u) => u.includes('/shards/') && u.includes('2010-2019')),
  };
}

describe('country profile in low-bandwidth mode (P-SH-16)', () => {
  it('holds a series with no value in its newest shard, says so, and loads it on request', async () => {
    const { olderRequested } = await profileAt('#/profile/m49:854?v=1&lite=1');
    const held = await screen.findByTestId('profile-held', undefined, { timeout: 5000 });
    expect(held).toHaveTextContent('1 series have no value for Burkina Faso in their latest decade');
    expect(screen.getByTestId('profile')).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByTestId('profile-coverage')).toHaveTextContent('Coverage is counted once the earlier years are loaded.');
    expect(olderRequested()).toBe(false);
    act(() => within(held).getByTestId('load-earlier').click());
    await waitFor(() => expect(screen.queryByTestId('profile-held')).toBeNull());
    expect(olderRequested()).toBe(true);
    await waitFor(() => expect(screen.getByTestId('profile-coverage')).toHaveTextContent('1 have a number for Burkina Faso'));
    expect(await screen.findByTestId('card-value')).toHaveTextContent('900');
  });

  it('without the mode, looks in the older shards at once', async () => {
    const { olderRequested } = await profileAt('#/profile/m49:854?v=1');
    await waitFor(() => expect(screen.getByTestId('profile')).toHaveAttribute('aria-busy', 'false'));
    expect(screen.queryByTestId('profile-held')).toBeNull();
    expect(olderRequested()).toBe(true);
  });
});

describe('country profile from the latest-value index (M3-02, ADR 0006)', () => {
  it.each([['#/profile/m49:854?v=1'], ['#/profile/m49:854?v=1&lite=1']])(
    'at %s, shows the latest value from the area file, reads no shard, and holds nothing',
    async (hash) => {
      const { requested } = await profileAt(hash, true);
      await waitFor(() => expect(screen.getByTestId('profile')).toHaveAttribute('aria-busy', 'false'));
      expect(screen.queryByTestId('profile-held')).toBeNull();
      // The 2019 value sits in the older decade shard; the area file carries it.
      expect(screen.getAllByTestId('card-value')[0]).toHaveTextContent('900');
      expect(requested.filter((u) => u.includes('/shards/'))).toEqual([]);
      expect(requested.filter((u) => u.includes('/index/latest'))).toEqual([
        '/data/fixture-0001/index/latest.json',
        '/data/fixture-0001/index/latest/m49/854.json',
      ]);
      expect(requested.some((u) => u.endsWith('/manifest.json'))).toBe(false);
    },
  );

  it('on contracts 1.15.0, reads fixed-dimension GT from the area file with zero shard requests (M5-02)', async () => {
    const gtId = 'faostat.gt.6996.723113.source-3050';
    const files = await buildFakeRelease({
      indexed: true,
      familyVersion: '1.15.0',
      seriesId: gtId,
      dimensions: [{ name: 'source', values: ['3050'] }],
      years: ['2024'],
      shards: { '2020': [row('m49:854', '2024', '12345.6', 12345.6, 'estimated', 'E', { source: '3050' })] },
    });
    const server = fakeServer(files);
    const requested: string[] = [];
    const r = renderAtHash(<App />, '#/profile/m49:854?v=1', 'en', async (url, init) => {
      requested.push(url);
      return server.fetcher(url, init);
    });
    stops.push(r.stop);
    const climate = await screen.findByTestId('profile-section-climate');
    await waitFor(() => expect(climate).toHaveAttribute('aria-busy', 'false'));
    expect(within(climate).getByTestId(`card-${gtId}`).querySelector('[data-testid="card-value"]')).toHaveTextContent('12,346');
    expect(requested.filter((u) => u.includes('/shards/'))).toEqual([]);
  });

  it('on contracts 1.15.0, shows missing fixed-dimension GT as missing with zero shard requests (M5-02)', async () => {
    const gtId = 'faostat.gt.6996.723113.source-3050';
    const files = await buildFakeRelease({
      indexed: true,
      familyVersion: '1.15.0',
      seriesId: gtId,
      dimensions: [{ name: 'source', values: ['3050'] }],
      years: ['2024'],
      shards: { '2020': [row('m49:854', '2024', '12345.6', 12345.6, 'estimated', 'E', { source: '3050' })] },
    });
    const server = fakeServer(files);
    const requested: string[] = [];
    const r = renderAtHash(<App />, '#/profile/fao:5000?v=1', 'en', async (url, init) => {
      requested.push(url);
      return server.fetcher(url, init);
    });
    stops.push(r.stop);
    const climate = await screen.findByTestId('profile-section-climate');
    await waitFor(() => expect(climate).toHaveAttribute('aria-busy', 'false'));
    expect(within(climate).getByTestId(`card-${gtId}`).querySelector('[data-testid="card-status"]')).toHaveTextContent('No value');
    expect(requested.filter((u) => u.includes('/shards/'))).toEqual([]);
  });

  it('on pre-1.15.0 releases (1.14.0), keeps the shard fallback for fixed-dimension GT so data is never shown as missing (M5-02)', async () => {
    const gtId = 'faostat.gt.6996.723113.source-3050';
    const files = await buildFakeRelease({
      indexed: true,
      familyVersion: '1.14.0',
      seriesId: gtId,
      dimensions: [{ name: 'source', values: ['3050'] }],
      years: ['2024'],
      shards: { '2020': [row('m49:854', '2024', '12345.6', 12345.6, 'estimated', 'E', { source: '3050' })] },
    });
    const server = fakeServer(files);
    const requested: string[] = [];
    const r = renderAtHash(<App />, '#/profile/m49:854?v=1', 'en', async (url, init) => {
      requested.push(url);
      return server.fetcher(url, init);
    });
    stops.push(r.stop);
    const climate = await screen.findByTestId('profile-section-climate');
    await waitFor(() => expect(climate).toHaveAttribute('aria-busy', 'false'));
    expect(within(climate).getByTestId(`card-${gtId}`).querySelector('[data-testid="card-value"]')).toHaveTextContent('12,346');
    expect(requested.some((u) => u.includes(`/shards/${gtId}/`))).toBe(true);
  });

  it.each([
    ['en', '#/profile/m49:854?v=1', 'Different periods'],
    ['fr', '#/profile/m49:854?v=1&lang=fr', 'Périodes différentes'],
  ] as const)(
    'notes differing native periods in the regional comparison table in %s without moving either value (M5-04)',
    async (lang, hash, noteText) => {
      const files = await buildFakeRelease({
        indexed: true,
        familyVersion: '1.15.0',
        seriesId: 'faostat.qcl.1717.5510',
        years: ['2019', '2024'],
        shards: {
          '2010': [row('m49:854', '2019', '900', 900, 'observed')],
          '2020': [row('fao:5000', '2024', '9999', 9999, 'observed')],
        },
      });
      const server = fakeServer(files);
      const r = renderAtHash(<App />, hash, lang, server.fetcher);
      stops.push(r.stop);
      const regional = await screen.findByTestId('profile-section-regional');
      act(() => within(regional).getByTestId('profile-region-quick').click());
      const table = await within(regional).findByTestId('profile-regional-table');
      const tr = table.querySelector('tr[data-series="faostat.qcl.1717.5510"]') as HTMLElement;
      expect(tr).toHaveAttribute('data-periods-differ', 'true');
      expect(within(tr).getByTestId('regional-periods-differ')).toHaveTextContent(noteText);
      expect(tr).toHaveTextContent('2019');
      expect(tr).toHaveTextContent('2024');
    },
  );
});
