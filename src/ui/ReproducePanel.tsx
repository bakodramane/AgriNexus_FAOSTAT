// Shared "Reproduce this view" panel (M5-09; R-FAO-04, R-EXP-02, R-BRAND-06, D-131).
// Shown across Agriculture, Food Security, Trade, Climate, Compare (trends, split, scatter, stories),
// and Profile. Reuses each view's existing CSV and metadata JSON handlers so every view keeps one
// export path, links each series to its catalogue entry, and provides a release-pinned share URL plus
// matching Example Gallery links or runnable TypeScript recipe commands.
import { useId, useState } from 'react';
import {
  buildShareUrl,
  buildViewRecipeCommand,
  DEFAULT_CATALOGUE_STATE,
  matchingGalleryExamples,
  serialiseHash,
  type Series,
  type SourceRelease,
  type ViewState,
} from '@/core';
import type { LoadedRelease } from '@/data';
import { useLang } from '@/i18n';
import { resolveSeriesSources } from './captionMeta';
import { derivedMethod } from './indicator/model';
import { ShareButton } from './ShareButton';

export interface ReproduceDownloadAction {
  id: string;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

export interface ReproducePanelProps {
  release: LoadedRelease;
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
  /** Series displayed in this view (deduplicated automatically). */
  seriesList: readonly Series[];
  /** Optional observed source release IDs for exact provenance; falls back to matching domain sources. */
  observedSourceIds?: ReadonlySet<string> | undefined;
  /** Existing view CSV and metadata JSON download handlers (single export path per view). */
  downloads: readonly ReproduceDownloadAction[];
  /** Trade bilateral-absent notice when TM bilateral shards are excluded (owner action 12, D-123). */
  bilateralAbsent?: boolean;
  /** Optional extra note shown inside the panel (e.g. partial load error warning). */
  extraNote?: string | null;
}

export function ReproducePanel(props: ReproducePanelProps) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <details
      className="reproduce-panel"
      data-testid="reproduce-panel"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="reproduce-panel__summary" data-testid="reproduce-toggle">
        {t('reproduce.heading')}
      </summary>
      {open && <ReproducePanelBody {...props} />}
    </details>
  );
}

function ReproducePanelBody({
  release,
  view,
  update,
  seriesList,
  observedSourceIds,
  downloads,
  bilateralAbsent = false,
  extraNote = null,
}: ReproducePanelProps) {
  const { t, lang } = useLang();
  const [recipeCopied, setRecipeCopied] = useState(false);
  const urlInputId = useId();
  const releaseId = release.pointer.release_id;

  const uniqueSeries = [...new Map(seriesList.map((s) => [s.series_id, s])).values()];
  const seriesIds = uniqueSeries.map((s) => s.series_id);
  const shareUrl = buildShareUrl(typeof window !== 'undefined' ? window.location.href : '', view, releaseId);
  const galleryIds = matchingGalleryExamples(seriesIds, view);
  const recipeCommand = buildViewRecipeCommand(releaseId, seriesIds);

  const sourcesByDomain = new Map<string, SourceRelease>();
  for (const src of resolveSeriesSources(release, uniqueSeries, observedSourceIds)) {
    if (src.domain && !sourcesByDomain.has(src.domain)) {
      sourcesByDomain.set(src.domain, src);
    }
  }

  const copyRecipe = () => {
    const done = () => setRecipeCopied(true);
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(recipeCommand).then(done, done);
    } else {
      done();
    }
  };

  const openCatalogueSeries = (seriesId: string) =>
    update(
      {
        module: 'catalogue',
        release: releaseId,
        catalogueSeries: seriesId,
        catalogue: null,
      },
      'push',
    );

  const openGallery = () =>
    update(
      {
        module: 'catalogue',
        release: releaseId,
        catalogueSeries: null,
        catalogue: { ...DEFAULT_CATALOGUE_STATE, tab: 'examples' },
      },
      'push',
    );

  const openBuildHub = () =>
    update(
      {
        module: 'build',
        release: releaseId,
        catalogueSeries: null,
        catalogue: null,
      },
      'push',
    );

  const provenanceLabel = (s: Series): string => {
    if (s.provenance_class === 'derived') {
      const m = derivedMethod(s);
      const method = m ? t(`indicator.methods.${m}`) : (s.derived_method_id ?? '');
      return method ? t('reproduce.provenance.derivedWithMethod', { method }) : t('reproduce.provenance.derivedFallback');
    }
    if (s.provenance_class === 'supplementary') {
      const src = s.domain ? sourcesByDomain.get(s.domain) : undefined;
      return src ? t('reproduce.provenance.supplementaryNamed', { publisher: src.publisher }) : t('indicator.provenance.supplementary');
    }
    return t('indicator.provenance.faostat');
  };

  const formatDimensions = (s: Series): string | null => {
    const dims = s.dimensions ?? [];
    if (dims.length === 0) return null;
    return dims.map((d) => `${d.name}=${d.values.join('|')}`).join(', ');
  };

  const galleryHref = serialiseHash({
    ...view,
    module: 'catalogue',
    release: releaseId,
    catalogueSeries: null,
    catalogue: { ...DEFAULT_CATALOGUE_STATE, tab: 'examples' },
  });
  const buildHref = serialiseHash({
    ...view,
    module: 'build',
    release: releaseId,
    catalogueSeries: null,
    catalogue: null,
  });

  return (
    <div className="reproduce-panel__body">
      <p className="reproduce-panel__intro">{t('reproduce.intro', { release: releaseId })}</p>

        {bilateralAbsent && (
          <p className="indicator__note" role="status" data-testid="reproduce-bilateral-absent">
            {t('reproduce.bilateralAbsent')}
          </p>
        )}
        {extraNote && (
          <p className="indicator__note" role="status" data-testid="reproduce-extra-note">
            {extraNote}
          </p>
        )}

        {/* 1. Release-pinned share URL */}
        <div className="reproduce-panel__block" data-testid="reproduce-share">
          <h3>{t('reproduce.shareHeading')}</h3>
          <div className="reproduce-panel__url-row">
            <label htmlFor={urlInputId} className="visually-hidden">
              {t('reproduce.shareUrlLabel')}
            </label>
            <input
              id={urlInputId}
              type="text"
              readOnly
              value={shareUrl}
              className="reproduce-panel__url-input"
              data-testid="reproduce-share-url"
              onFocus={(e) => e.currentTarget.select()}
            />
            <ShareButton view={view} releaseId={releaseId} testIdPrefix="reproduce-share-btn" />
          </div>
        </div>

        {/* 2. Source references for every series in view */}
        <div className="reproduce-panel__block" data-testid="reproduce-sources">
          <h3>{t('reproduce.sourcesHeading')}</h3>
          {uniqueSeries.length === 0 ? (
            <p>{t('reproduce.noSeries')}</p>
          ) : (
            <ul className="reproduce-panel__series-list">
              {uniqueSeries.map((s) => {
                const src = s.domain ? sourcesByDomain.get(s.domain) : undefined;
                const dims = formatDimensions(s);
                const catHref = serialiseHash({
                  ...view,
                  module: 'catalogue',
                  release: releaseId,
                  catalogueSeries: s.series_id,
                  catalogue: null,
                });
                const codes = [
                  s.domain ? `${t('reproduce.codeDomain')} ${s.domain}` : null,
                  s.item?.code ? `${t('reproduce.codeItem')} ${s.item.code}` : null,
                  s.element?.code ? `${t('reproduce.codeElement')} ${s.element.code}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <li key={s.series_id} className="reproduce-panel__series-item" data-testid={`reproduce-series-${s.series_id}`}>
                    <div className="reproduce-panel__series-head">
                      <strong>{s.label[lang]}</strong>{' '}
                      <code className="reproduce-panel__code">{s.series_id}</code>
                      <span className="reproduce-panel__badge" data-testid={`reproduce-prov-${s.series_id}`}>
                        {provenanceLabel(s)}
                      </span>
                      {s.status === 'experimental' && (
                        <span className="reproduce-panel__badge reproduce-panel__badge--exp" data-testid={`reproduce-exp-${s.series_id}`}>
                          {t('climate.experimentalSuffix')}
                        </span>
                      )}
                    </div>
                    <p className="reproduce-panel__meta">
                      {codes && <span data-testid={`reproduce-codes-${s.series_id}`}>{codes}</span>}
                      {dims && <span> · {t('reproduce.dimensions', { dims })}</span>}
                      {src && (
                        <span>
                          {' '}
                          · {t('reproduce.sourceLine', { id: src.source_release_id, edition: src.edition, licence: src.licence || src.licence_id })}
                        </span>
                      )}
                      {!src && <span> · {t('reproduce.licenceOnly', { licence: s.licence_id })}</span>}
                    </p>
                    <p className="reproduce-panel__citation">{s.citation}</p>
                    <a
                      href={catHref}
                      data-testid={`reproduce-catalogue-${s.series_id}`}
                      onClick={(e) => {
                        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        openCatalogueSeries(s.series_id);
                      }}
                    >
                      {t('reproduce.openCatalogue')}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 3. Filtered data and metadata downloads */}
        {downloads.length > 0 && (
          <div className="reproduce-panel__block" data-testid="reproduce-downloads">
            <h3>{t('reproduce.downloadsHeading')}</h3>
            <div className="indicator__buttons">
              {downloads.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  disabled={d.disabled}
                  data-testid={`reproduce-dl-${d.id}`}
                  onClick={d.onClick}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4. Recipe command and matching Example Gallery links */}
        <div className="reproduce-panel__block" data-testid="reproduce-recipe">
          <h3>{t('reproduce.recipeHeading')}</h3>
          <p className="reproduce-panel__meta">{t('reproduce.recipeIntro')}</p>
          <div className="reproduce-panel__code-bar">
            <span>{t('reproduce.recipeCommandLabel')}</span>
            <button
              type="button"
              data-testid="reproduce-copy-recipe"
              aria-label={`${recipeCopied ? t('build.copied') : t('build.copy')}: ${t('reproduce.recipeCommandLabel')}`}
              onClick={copyRecipe}
            >
              {recipeCopied ? t('build.copied') : t('build.copy')}
            </button>
          </div>
          <pre
            className="reproduce-panel__pre"
            tabIndex={0}
            role="region"
            aria-label={t('reproduce.recipeCommandLabel')}
            data-testid="reproduce-recipe-command"
          >
            <code>{recipeCommand}</code>
          </pre>
          <div className="reproduce-panel__links">
            {galleryIds.length > 0 && (
              <a
                href={galleryHref}
                data-testid="reproduce-gallery-link"
                onClick={(e) => {
                  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  openGallery();
                }}
              >
                {t('reproduce.matchingGallery', {
                  count: galleryIds.length,
                  example: (t as unknown as (k: string) => string)(`gallery.examples.${galleryIds[0]}.title`),
                })}
              </a>
            )}
            <a
              href={buildHref}
              data-testid="reproduce-build-link"
              onClick={(e) => {
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                openBuildHub();
              }}
            >
              {t('reproduce.openBuildHub')}
            </a>
          </div>
      </div>
    </div>
  );
}
