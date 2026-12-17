// Shared helper building ImageCaptionSpec and ImageCaptionLabels from loaded release metadata
// (M5-09; R-EXP-04, R-STAT-05, R-BRAND-01 to R-BRAND-06). Zero feature-to-feature imports.
import type { TFunction } from 'i18next';
import {
  buildImageCaptionLines,
  type ImageCaptionLabels,
  type ImageCaptionSpec,
  type ImageSourceMeta,
  isoAccessDate,
  type Series,
  type SourceRelease,
} from '@/core';
import type { LoadedGeometry, LoadedRelease } from '@/data';
import { DEVELOPER_NAME, type Lang } from '@/i18n';
import { derivedMethod } from './indicator/model';

export function captionLabels(t: TFunction): ImageCaptionLabels {
  return {
    period: t('exportImage.caption.period'),
    source: t('exportImage.caption.source'),
    release: t('exportImage.caption.release'),
    licence: t('exportImage.caption.licence'),
    accessed: t('exportImage.caption.accessed'),
    boundaries: t('exportImage.caption.boundaries'),
    experimental: t('exportImage.caption.experimental'),
    notRankEligible: t('exportImage.caption.notRankEligible'),
    derived: (method) => t('exportImage.caption.derived', { method }),
    synthetic: t('exportImage.caption.synthetic'),
  };
}

/** Resolve deduplicated SourceRelease objects for one or more series, optionally scoped to observed source IDs. */
export function resolveSeriesSources(
  release: LoadedRelease,
  seriesList: readonly Series[],
  observedSourceIds?: ReadonlySet<string>,
): SourceRelease[] {
  const found = new Map<string, SourceRelease>();
  if (observedSourceIds && observedSourceIds.size > 0) {
    for (const id of observedSourceIds) {
      const s = release.sourceById.get(id);
      if (s) found.set(s.source_release_id, s);
    }
  }
  if (found.size === 0) {
    const domains = new Set(seriesList.map((s) => s.domain).filter(Boolean));
    for (const src of release.sources) {
      if (src.domain && domains.has(src.domain)) {
        found.set(src.source_release_id, src);
      }
    }
  }
  return [...found.values()].sort((a, b) => a.source_release_id.localeCompare(b.source_release_id));
}

export interface BuildSeriesCaptionInput {
  kind: 'chart' | 'map';
  release: LoadedRelease;
  seriesList: readonly Series[];
  title?: string;
  unit?: string;
  periods: string;
  observedSourceIds?: ReadonlySet<string>;
  geometry?: LoadedGeometry | null;
  bilateral?: boolean;
  extraNotes?: readonly string[];
  lang: Lang;
  t: TFunction;
}

export function buildSeriesCaptionLines(input: BuildSeriesCaptionInput): string[] {
  const { kind, release, seriesList, periods, observedSourceIds, geometry, bilateral, extraNotes, lang, t } = input;
  const sources = resolveSeriesSources(release, seriesList, observedSourceIds);
  const sourceMeta: ImageSourceMeta[] = sources.map((s) => ({
    label: s.domain ? `${s.publisher} ${s.domain}` : s.publisher,
    edition: s.edition,
    sourceReleaseId: s.source_release_id,
  }));
  const licences = [
    ...new Set([
      ...sources.map((s) => s.licence || s.licence_id),
      ...seriesList.map((s) => s.licence_id),
    ]),
  ].filter(Boolean);

  const primary = seriesList[0];
  const derivedSeries = seriesList.find((s) => s.provenance_class === 'derived');
  const methodKey = derivedSeries ? derivedMethod(derivedSeries) : null;
  const derivedText = derivedSeries
    ? methodKey
      ? t(`indicator.methods.${methodKey}`)
      : (derivedSeries.derived_method_id ?? t('reproduce.provenance.derivedFallback'))
    : null;

  const spec: ImageCaptionSpec = {
    kind,
    title: input.title ?? seriesList.map((s) => s.label[lang]).join(' · '),
    unit: input.unit ?? (primary?.unit.label[lang] ?? ''),
    periods,
    sources: sourceMeta,
    releaseId: release.pointer.release_id,
    synthetic: release.manifest.synthetic,
    licences,
    accessDate: isoAccessDate(),
    disclaimer: t('disclaimer.text', { developer: DEVELOPER_NAME }),
    boundaryAttribution: kind === 'map' ? (geometry?.record.attribution[lang] ?? null) : null,
    boundaryDisclaimer: kind === 'map' ? (geometry?.record.disclaimer[lang] ?? null) : null,
    experimental: seriesList.some((s) => s.status === 'experimental'),
    notRankEligible: seriesList.some((s) => s.rank_eligible === false),
    derivedMethod: derivedText,
    bilateralThirdPartyNote: bilateral ? t('exportImage.caption.bilateralThirdParty') : null,
    extraNotes,
  };
  return buildImageCaptionLines(spec, captionLabels(t));
}
