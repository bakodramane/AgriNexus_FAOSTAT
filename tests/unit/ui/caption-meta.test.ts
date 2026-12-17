// The export caption keeps two independent facts apart: the register status ("experimental", F-2)
// and ranking eligibility (rank_eligible). Neither may be inferred from the other.
import { describe, expect, it } from 'vitest';
import type { Series } from '@/core';
import type { LoadedRelease } from '@/data';
import { createI18n, en, fr, type Lang } from '@/i18n';
import { buildSeriesCaptionLines } from '@/ui/captionMeta';

const release = {
  pointer: { release_id: 'test-release' },
  manifest: { synthetic: false },
  sources: [],
  sourceById: new Map(),
} as unknown as LoadedRelease;

const series = (status: 'stable' | 'experimental', rank_eligible: boolean): Series =>
  ({
    series_id: 'faostat.qcl.15.5510',
    domain: 'QCL',
    status,
    rank_eligible,
    provenance_class: 'source',
    licence_id: 'CC-BY-4.0',
    label: { en: 'Wheat production', fr: 'Production de blé' },
    unit: { label: { en: 't', fr: 't' } },
  }) as unknown as Series;

const caption = (lang: Lang, s: Series): string => {
  const t = createI18n(lang).getFixedT(lang);
  return buildSeriesCaptionLines({ kind: 'chart', release, seriesList: [s], periods: '2024', lang, t }).join('\n');
};

describe.each([
  ['en', en.exportImage.caption],
  ['fr', fr.exportImage.caption],
] as const)('export caption status and ranking facts (%s)', (lang, dict) => {
  it('experimental and rank-eligible: the experimental line, with no ranking claim', () => {
    const text = caption(lang, series('experimental', true));
    expect(text).toContain(dict.experimental);
    expect(text).not.toContain(dict.notRankEligible);
    expect(dict.experimental).not.toMatch(/rank|class/i);
  });

  it('stable and not rank-eligible: the ranking line only', () => {
    const text = caption(lang, series('stable', false));
    expect(text).toContain(dict.notRankEligible);
    expect(text).not.toContain(dict.experimental);
  });

  it('experimental and not rank-eligible: both lines', () => {
    const text = caption(lang, series('experimental', false));
    expect(text).toContain(dict.experimental);
    expect(text).toContain(dict.notRankEligible);
  });

  it('stable and rank-eligible: neither line', () => {
    const text = caption(lang, series('stable', true));
    expect(text).not.toContain(dict.experimental);
    expect(text).not.toContain(dict.notRankEligible);
  });
});
