// Parity checks ported from AgriWorld tests/unit/i18n.test.ts (keys, placeholders) and Food Trade
// Navigator tests/i18n.test.ts (shape, no empty or untranslated strings), at the SHAs pinned in
// docs/UPSTREAM_AUDIT.md. French typography rules: R-UX-07.
import { describe, expect, it } from 'vitest';
import { en, fr, MESSAGES, type Messages } from '@/i18n';

/** Every leaf as [path, text]; paths are arrays because keys may contain dots. */
function leaves(o: unknown, prefix: string[] = []): [string, string][] {
  if (typeof o === 'string') return [[prefix.join('.'), o]];
  if (typeof o !== 'object' || o === null) throw new Error(`non-string leaf at ${prefix.join('.')}`);
  return Object.entries(o).flatMap(([k, v]) => leaves(v, [...prefix, k]));
}
const placeholders = (s: string) => (s.match(/{{\s*\w+\s*}}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();
const EN = new Map(leaves(en));
const FR = new Map(leaves(fr));

/** Problems with French spacing and apostrophes in one string (empty when it is correct). */
export function frenchTypographyIssues(text: string): string[] {
  const issues: string[] = [];
  // Ignore URLs, placeholders, and times such as 10:30 before checking punctuation.
  const s = text.replace(/https?:\/\/\S+/g, 'URL').replace(/{{\s*\w+\s*}}/g, 'X').replace(/\d:\d/g, '0h0');
  for (const m of s.matchAll(/(.?)([:;!?])/g)) {
    const before = m[1] ?? '';
    const mark = m[2] ?? '';
    if (mark === ':' && before !== '\u00a0' && before !== '\u202f') issues.push(`no-break space needed before "${mark}"`);
    if (mark !== ':' && before !== '\u202f' && before !== '\u00a0') issues.push(`narrow no-break space needed before "${mark}"`);
  }
  if (s.includes("'")) issues.push('straight apostrophe; use ’');
  if (/ [\u00a0\u202f]|[\u00a0\u202f] /.test(s)) issues.push('doubled space');
  return issues;
}

describe('dictionary parity (R-UX-07, P-SH-10)', () => {
  it('French has exactly the English keys', () => {
    expect([...FR.keys()].sort()).toEqual([...EN.keys()].sort());
  });

  it('placeholders match between languages', () => {
    for (const [key, text] of EN) expect(placeholders(FR.get(key) ?? ''), key).toEqual(placeholders(text));
  });

  it('no string is empty, and no long English sentence is left untranslated', () => {
    for (const [key, text] of FR) {
      expect(text.trim(), `fr.${key}`).not.toBe('');
      const source = EN.get(key) ?? '';
      if (source.split(' ').length > 3) expect(text, `fr.${key} is untranslated`).not.toBe(source);
    }
  });

  it('every supported language is registered', () => {
    expect(Object.keys(MESSAGES).sort()).toEqual(['en', 'fr']);
    const shape: Messages = fr; // compile-time parity: this line fails typecheck if fr drifts
    expect(shape).toBe(fr);
  });
});

describe('French typography (R-UX-07)', () => {
  it('the checker catches each kind of mistake', () => {
    expect(frenchTypographyIssues('Note : texte')).toHaveLength(1);
    expect(frenchTypographyIssues('Note: texte')).toHaveLength(1);
    expect(frenchTypographyIssues('Vraiment ?')).toHaveLength(1);
    expect(frenchTypographyIssues("l'éditeur")).toEqual(['straight apostrophe; use ’']);
    expect(frenchTypographyIssues('Note\u00a0: texte ; suite\u202f!')).toHaveLength(1);
    expect(frenchTypographyIssues('Note\u00a0: texte\u202f; suite\u202f! https://x.org/a?b=1 à 10:30 {{n}}')).toEqual([]);
  });

  it('every French string follows French spacing and apostrophe rules', () => {
    for (const [key, text] of FR) expect(frenchTypographyIssues(text), `fr.${key}`).toEqual([]);
  });

  it('English strings have no space before punctuation and no French spacing', () => {
    for (const [key, text] of EN) {
      expect(text, `en.${key}`).not.toMatch(/[ \u00a0\u202f][:;!?]/);
    }
  });
});
