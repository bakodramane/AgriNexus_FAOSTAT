// Parity checks ported from AgriWorld tests/unit/i18n.test.ts (keys, placeholders) and Food Trade
// Navigator tests/i18n.test.ts (shape, no empty or untranslated strings), at the SHAs pinned in
// docs/UPSTREAM_AUDIT.md. French typography rules: R-UX-07.
import { describe, expect, it } from 'vitest';
import { en, fr, MESSAGES, type Messages } from '@/i18n';
import exceptions from './french-typography-exceptions.json';

/** Every leaf as [path, text]; paths are arrays because keys may contain dots. */
function leaves(o: unknown, prefix: string[] = []): [string, string][] {
  if (typeof o === 'string') return [[prefix.join('.'), o]];
  if (typeof o !== 'object' || o === null) throw new Error(`non-string leaf at ${prefix.join('.')}`);
  return Object.entries(o).flatMap(([k, v]) => leaves(v, [...prefix, k]));
}
const placeholders = (s: string) => (s.match(/{{\s*\w+\s*}}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();
const EN = new Map(leaves(en));
const FR = new Map(leaves(fr));

/**
 * Explicit allowlist of non-French-prose tokens excluded before checking narrow no-break spaces: URLs,
 * i18next placeholders, 24-hour clock literals, and machine codes with namespace colons. The list is in a
 * JSON file so that pipeline/tests/test_french_typography.py applies the same one to config/ and src/core.
 */
export const FRENCH_TYPOGRAPHY_EXCEPTIONS: ReadonlyArray<{ name: string; pattern: RegExp; placeholder: string }> =
  exceptions.map((e) => ({ name: e.name, pattern: new RegExp(e.pattern, 'g'), placeholder: e.placeholder }));

/** Top-level namespaces that must exist in both EN and FR dictionaries (every shell and module). */
const REQUIRED_MODULE_NAMESPACES = [
  'app',
  'shell',
  'modules',
  'link',
  'notice',
  'data',
  'language',
  'theme',
  'disclaimer',
  'value',
  'status',
  'map',
  'indicator',
  'thread',
  'trade',
  'agriculture',
  'climate',
  'valueCard',
  'tableTools',
  'filterSheet',
  'withheld',
  'overview',
  'profile',
  'compare',
  'foodSecurity',
  'tradeMetrics',
  'units',
  'stories',
  'search',
  'catalogue',
  'gallery',
  'build',
  'share',
  'exportImage',
  'reproduce',
] as const;

/** Short cognates, proper names, symbols, and pure-template keys allowed to match identically between EN and FR. */
const ALLOWED_IDENTICAL_EN_FR_KEYS = new Set([
  'overview.home.mapHeading',
  'valueCard.licence',
  'valueCard.citation',
  'app.name',
  'notice.info',
  'shell.navLabel',
  'shell.menu',
  'shell.officialSuffix',
  'shell.officialLinkLabel',
  'modules.agriculture',
  'data.sourceLicence',
  'data.sources.faostat',
  'language.names.en',
  'language.names.fr',
  'map.projection.globe',
  'indicator.change.unit.absolute',
  'indicator.change.columns.start',
  'indicator.change.columns.end',
  'indicator.mapHeading',
  'trade.foodBalance.roles.production',
  'valueCard.source',
  'profile.sections.nutrition.heading',
  'compare.heading',
  'compare.scatter.alignedPeriodLabel',
  'compare.scatter.statPearson',
  'compare.scatter.statSpearman',
  'stories.badges.provenance.faostat',
  'search.activeAnnouncement',
  'catalogue.filters.source',
  'catalogue.filters.licence',
  'catalogue.roadmap.criteria.licence',
  'catalogue.detail.licence',
  'catalogue.detail.citation',
  'gallery.inputRoles.production',
  'build.recipes.items.python.language',
  'build.recipes.items.typescript.language',
  'exportImage.caption.source',
  'exportImage.caption.licence',
  'reproduce.licenceOnly',
]);

/** Problems with French spacing and apostrophes in one string (empty when it is correct). */
export function frenchTypographyIssues(text: string): string[] {
  const issues: string[] = [];
  let s = text;
  for (const ex of FRENCH_TYPOGRAPHY_EXCEPTIONS) {
    s = s.replace(ex.pattern, ex.placeholder);
  }
  for (const m of s.matchAll(/(.?)([:;!?])/g)) {
    const before = m[1] ?? '';
    const mark = m[2] ?? '';
    if (before !== '\u202f') issues.push(`narrow no-break space needed before "${mark}"`);
  }
  for (const m of s.matchAll(/«(.?)/g)) {
    if ((m[1] ?? '') !== '\u202f') issues.push('narrow no-break space needed after "«"');
  }
  for (const m of s.matchAll(/(.?)»/g)) {
    if ((m[1] ?? '') !== '\u202f') issues.push('narrow no-break space needed before "»"');
  }
  if (s.includes("'")) issues.push('straight apostrophe; use ’');
  if (/ [\u00a0\u202f]|[\u00a0\u202f] /.test(s)) issues.push('doubled space');
  return issues;
}

describe('dictionary parity (R-UX-07, P-SH-10)', () => {
  it('covers every shell and module namespace in both EN and FR', () => {
    const enNamespaces = Object.keys(en).sort();
    const frNamespaces = Object.keys(fr).sort();
    expect(enNamespaces).toEqual([...REQUIRED_MODULE_NAMESPACES].sort());
    expect(frNamespaces).toEqual([...REQUIRED_MODULE_NAMESPACES].sort());
  });

  it('French has exactly the English keys (no missing, extra, or empty keys)', () => {
    expect([...FR.keys()].sort()).toEqual([...EN.keys()].sort());
    for (const [key, text] of EN) expect(text.trim(), `en.${key}`).not.toBe('');
    for (const [key, text] of FR) expect(text.trim(), `fr.${key}`).not.toBe('');
  });

  it('placeholders match between languages', () => {
    for (const [key, text] of EN) expect(placeholders(FR.get(key) ?? ''), key).toEqual(placeholders(text));
  });

  it('no English string is left untranslated in French (outside the explicit cognate/code allowlist)', () => {
    for (const [key, text] of FR) {
      const source = EN.get(key) ?? '';
      if (!ALLOWED_IDENTICAL_EN_FR_KEYS.has(key)) {
        expect(text, `fr.${key} matches en.${key} — translate or justify in allowlist`).not.toBe(source);
      }
    }
  });

  it('every supported language is registered', () => {
    expect(Object.keys(MESSAGES).sort()).toEqual(['en', 'fr']);
    const shape: Messages = fr; // compile-time parity: this line fails typecheck if fr drifts
    expect(shape).toBe(fr);
  });
});

describe('French typography (R-UX-07, P-SH-10)', () => {
  it('the checker catches each kind of mistake, including guillemets and colons', () => {
    expect(frenchTypographyIssues('Note : texte')).toHaveLength(1);
    expect(frenchTypographyIssues('Note: texte')).toHaveLength(1);
    expect(frenchTypographyIssues('Note\u00a0: texte')).toHaveLength(1);
    expect(frenchTypographyIssues('Vraiment ?')).toHaveLength(1);
    expect(frenchTypographyIssues('Citation « texte »')).toEqual([
      'narrow no-break space needed after "«"',
      'narrow no-break space needed before "»"',
    ]);
    expect(frenchTypographyIssues('Citation «\u00a0texte\u00a0»')).toEqual([
      'narrow no-break space needed after "«"',
      'narrow no-break space needed before "»"',
    ]);
    expect(frenchTypographyIssues("l'éditeur")).toEqual(['straight apostrophe; use ’']);
    expect(frenchTypographyIssues('Note\u202f: texte ; suite\u202f!')).toHaveLength(1);
    expect(
      frenchTypographyIssues(
        'Note\u202f: «\u202ftexte\u202f»\u202f; suite\u202f! https://x.org/a?b=1 à 10:30 m49:854 {{n}}',
      ),
    ).toEqual([]);
  });

  it('every French string follows French narrow no-break spacing, guillemet, and apostrophe rules', () => {
    for (const [key, text] of FR) expect(frenchTypographyIssues(text), `fr.${key}`).toEqual([]);
  });

  it('English strings have no space before punctuation and no French spacing', () => {
    for (const [key, text] of EN) {
      expect(text, `en.${key}`).not.toMatch(/[ \u00a0\u202f][:;!?]/);
    }
  });
});
