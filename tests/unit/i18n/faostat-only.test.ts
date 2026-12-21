// The FAOSTAT-only edition (D-142): no interface text presents the UNICEF feed as a source of this release's data.
// The Data Catalogue's "not included" entry comes from the release (catalogue/domains.json), not from these messages.
import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/messages/en';
import { fr } from '@/i18n/messages/fr';

function strings(node: unknown, path = ''): [string, string][] {
  if (typeof node === 'string') return [[path, node]];
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => strings(v, `${path}.${k}`));
  return [];
}

describe('FAOSTAT-only edition messages', () => {
  it.each([
    ['en', en],
    ['fr', fr],
  ])('%s: no message names UNICEF or the UNICEF SDMX feed', (_name, dict) => {
    const hits = strings(dict).filter(([, text]) => /unicef|sdmx/i.test(text));
    expect(hits).toEqual([]);
  });
});
