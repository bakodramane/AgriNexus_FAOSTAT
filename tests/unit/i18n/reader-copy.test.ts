// Reader copy carries no internal ids (UX-09): no "owner action", decision (D-nnn), licence-register (L-nn),
// requirement (R-AREA-nn), owner-decision (OD-nn), or parity (P-XX-nn) references in any EN or FR string. A reason
// stays in plain words ("not yet cleared for redistribution", "the source's terms do not allow it"), and the
// reader can check it through the catalogue link. Ids belong in code comments, docs, and developer-facing places.
// The allowlist is for strings that are not reader copy; it is empty.
import { describe, expect, it } from 'vitest';
import { en, fr } from '@/i18n';

const ID_PATTERNS: ReadonlyArray<readonly [string, RegExp]> = [
  ['owner action', /owner action|action propriétaire/i],
  ['decision id', /\bD-\d{1,3}\b/],
  ['licence-register id', /\bL-\d{2}\b/],
  ['requirement id', /\bR-[A-Z]+-\d+\b/],
  ['owner-decision id', /\bOD-\d+\b/],
  ['parity id', /\bP-[A-Z]{2}-\d+\b/],
];

/** Keys (dotted paths) allowed to hold an id because they are not reader copy. Empty. */
const ALLOWLIST: readonly string[] = [];

function leaves(o: unknown, prefix: string[] = []): [string, string][] {
  if (typeof o === 'string') return [[prefix.join('.'), o]];
  if (typeof o !== 'object' || o === null) return [];
  return Object.entries(o).flatMap(([k, v]) => leaves(v, [...prefix, k]));
}

describe('reader copy has no internal ids (UX-09)', () => {
  for (const [lang, messages] of [
    ['en', en],
    ['fr', fr],
  ] as const) {
    it(`${lang}: no string names an owner action, a decision, a licence-register row, or a requirement`, () => {
      const found = leaves(messages)
        .filter(([key]) => !ALLOWLIST.includes(key))
        .flatMap(([key, text]) => ID_PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => `${key} (${name})`));
      expect(found).toEqual([]);
    });
  }

  it('keeps an empty allowlist, so a new id in reader copy fails the scan', () => {
    expect(ALLOWLIST).toEqual([]);
  });

  it('the patterns catch what they are meant to catch', () => {
    const hits = (s: string) => ID_PATTERNS.filter(([, re]) => re.test(s)).length;
    expect(hits('withheld (owner action 12, D-123)')).toBeGreaterThan(0);
    expect(hits('action propriétaire 4')).toBeGreaterThan(0);
    expect(hits('Detailed trade matrix (FAOSTAT TM, L-02)')).toBeGreaterThan(0);
    expect(hits('Proposed coverage roadmap (R-FAO-05)')).toBeGreaterThan(0);
    expect(hits('Prevalence of undernourishment (PoU) and FIES; ICP-based; IPC/CH; ISO-3166')).toBe(0);
  });
});
