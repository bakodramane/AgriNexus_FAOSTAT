// The release's quality checks (R-GATE, reconciliation): counts read from validation.json, verified by
// the manifest hash, shown in the release panel only when opened.
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { checksFrom } from '@/data';
import { renderAtHash } from '../render';
import { buildFakeRelease, fakeServer } from './fake-release';

const REPORT = {
  release_id: 'fixture-0001',
  synthetic: true,
  errors: [],
  warnings: [{ code: 'yield_identity', message: 'x', count: 1426, examples: [] }],
  skipped: [],
  reconciliation: { method: 'm', seed: 20261210, population: 1047625, sample_size: 1411, strata: [{ stratum: 'a', population: 1, sampled: 1 }], checked_fields: ['value'], mismatches: 0, examples: [] },
  derived_check: { method: 'm', series: 49, checked: 451677, mismatches: 0, examples: [] },
};

const stops: (() => void)[] = [];
afterEach(() => {
  while (stops.length) stops.pop()?.();
});

describe('release checks', () => {
  it('reads the counts, and refuses a malformed report', () => {
    expect(checksFrom(REPORT, 'validation.json')).toEqual({
      path: 'validation.json',
      errors: 0,
      warnings: [{ code: 'yield_identity', count: 1426 }],
      reconciliation: { seed: 20261210, population: 1047625, sampled: 1411, strata: 1, mismatches: 0 },
      derived: { series: 49, checked: 451677, mismatches: 0 },
    });
    expect(checksFrom({ errors: [], warnings: [] }, 'v.json')).toMatchObject({ reconciliation: null, derived: null });
    expect(() => checksFrom({ errors: [], warnings: [{ code: 'x', count: -1 }] }, 'v.json')).toThrow();
    expect(() => checksFrom({ ...REPORT, reconciliation: { ...REPORT.reconciliation, mismatches: '0' } }, 'v.json')).toThrow();
  });

  it('the panel loads them only when opened, and says what a sample shows', async () => {
    const server = fakeServer(await buildFakeRelease({ validation: REPORT }));
    const r = renderAtHash(<App />, '#/overview?v=1', 'en', server.fetcher);
    stops.push(r.stop);
    const details = await screen.findByTestId('release-checks');
    expect(server.requests.some((u) => u.endsWith('validation.json'))).toBe(false);
    act(() => {
      (details as HTMLDetailsElement).open = true;
      details.dispatchEvent(new Event('toggle'));
    });
    expect(await screen.findByTestId('check-reconciliation')).toHaveTextContent(
      '1,411 of 1,047,625 published source observations, drawn in 1 strata, were re-read from the source files by a separate reader: 0 mismatches.',
    );
    expect(screen.getByTestId('check-derived')).toHaveTextContent('All 451,677 values of the 49 derived series were recomputed');
    expect(screen.getByTestId('check-warnings')).toHaveTextContent('yield_identity (1,426)');
    expect(screen.getByText(/it does not prove that every value does/)).toBeInTheDocument();
    expect(screen.getByTestId('check-report')).toHaveAttribute('href', '/data/fixture-0001/validation.json');
    await waitFor(() => expect(server.requests.filter((u) => u.endsWith('validation.json'))).toHaveLength(1));
  });

  it('a report that does not match its hash is refused', async () => {
    const files = await buildFakeRelease({
      validation: REPORT,
      mutate: (f) => {
        for (const k of f.keys()) if (k.endsWith('validation.json')) f.set(k, new TextEncoder().encode('{"errors":[],"warnings":[]}\n'));
      },
    });
    const r = renderAtHash(<App />, '#/overview?v=1', 'en', fakeServer(files).fetcher);
    stops.push(r.stop);
    const details = await screen.findByTestId('release-checks');
    act(() => {
      (details as HTMLDetailsElement).open = true;
      details.dispatchEvent(new Event('toggle'));
    });
    await waitFor(() => expect(details.querySelector('[role="status"]')?.textContent).not.toBe('Loading the data release…'));
    expect(screen.queryByTestId('check-reconciliation')).toBeNull();
  });
});
