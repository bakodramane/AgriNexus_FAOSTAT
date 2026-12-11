// The country profile in low-bandwidth mode (P-SH-16): a series without a value for the area in its
// newest shard is held, said so, and loaded on request; coverage waits for every series' answer.
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { renderAtHash } from '../render';
import { buildFakeRelease, fakeServer, row } from '../data/fake-release';

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

async function profileAt(hash: string) {
  const files = await buildFakeRelease({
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
  return { olderRequested: () => requested.some((u) => u.includes('/shards/') && u.includes('2010-2019')) };
}

describe('country profile in low-bandwidth mode (P-SH-16)', () => {
  it('holds a series with no value in its newest shard, says so, and loads it on request', async () => {
    const { olderRequested } = await profileAt('#/profile/m49:854?v=1&lite=1');
    const held = await screen.findByTestId('profile-held');
    expect(held).toHaveTextContent('1 series have no value for Burkina Faso in their latest decade');
    expect(screen.getByTestId('profile')).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByTestId('profile-coverage')).toHaveTextContent('Coverage is counted once the earlier years are loaded.');
    expect(olderRequested()).toBe(false);
    act(() => within(held).getByTestId('load-earlier').click());
    await waitFor(() => expect(screen.queryByTestId('profile-held')).toBeNull());
    expect(olderRequested()).toBe(true);
    await waitFor(() => expect(screen.getByTestId('profile-coverage')).not.toHaveTextContent('once the earlier years'));
    expect(screen.getAllByTestId('card-value').length).toBeGreaterThan(0);
  });

  it('without the mode, looks in the older shards at once', async () => {
    const { olderRequested } = await profileAt('#/profile/m49:854?v=1');
    await waitFor(() => expect(screen.getByTestId('profile')).toHaveAttribute('aria-busy', 'false'));
    expect(screen.queryByTestId('profile-held')).toBeNull();
    expect(olderRequested()).toBe(true);
  });
});
