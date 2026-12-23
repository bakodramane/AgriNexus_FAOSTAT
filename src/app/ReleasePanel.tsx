// Overview of the loaded data release (R-REL-03): release id, build date, contents, and the as-of
// date of every source, and its quality checks on request (R-GATE). Synthetic releases carry a
// visible warning (R-REL-05).
import { useState } from 'react';
import { type AsOf, asOfDates, type LoadedRelease, type ReleaseState, useReleaseChecks } from '@/data';
import { formatDate, formatNumber, useLang } from '@/i18n';
import { StateMessage } from '@/ui/StateMessage';

/** A readable name for a source release: "FAOSTAT QCL", "Natural Earth boundaries (countries)". */
function sourceLabel(s: AsOf, t: ReturnType<typeof useLang>['t']): string {
  if (s.sourceId === 'faostat' && s.domain) return t('data.sources.faostat', { domain: s.domain });
  const layer = s.sourceReleaseId.split(':')[1];
  if (s.sourceId === 'natural_earth' && layer === 'admin0-countries') return t('data.sources.naturalEarthCountries');
  if (s.sourceId === 'natural_earth' && layer === 'admin0-disputed') return t('data.sources.naturalEarthDisputed');
  return s.domain ?? s.sourceReleaseId;
}

export function ReleaseStatus({ state }: { state: ReleaseState }) {
  const { t } = useLang();
  if (state.status === 'loading') return <p role="status">{t('data.loading')}</p>;
  // An HTTP failure at this stage is the release pointer or manifest: nothing has been published.
  if (state.status === 'error') return <StateMessage kind="error" role="status">{state.error === 'http' ? t('data.none') : t(`data.errors.${state.error}`)}</StateMessage>;
  if (state.status === 'stale') {
    return (
      <p role="status" data-testid="stale-release">
        {t('data.staleRelease', { id: state.release.pointer.release_id })}
      </p>
    );
  }
  return null;
}

export function ReleasePanel({ state }: { state: ReleaseState }) {
  const { t, lang } = useLang();
  if (!state.release) return null;
  const { manifest } = state.release;
  return (
    <section aria-labelledby="release-heading" className="release" data-testid="release-panel">
      <h2 id="release-heading">{t('data.releaseHeading')}</h2>
      {manifest.synthetic && (
        <p className="release__synthetic" data-testid="synthetic-warning">
          <strong>{t('data.synthetic')}</strong>
        </p>
      )}
      <dl className="release__facts">
        <dt>{t('data.releaseLabel')}</dt>
        <dd>
          <span lang={lang}>{manifest.title[lang]}</span> (<code>{manifest.release_id}</code>)
        </dd>
        <dt>{t('data.builtLabel')}</dt>
        <dd>{formatDate(manifest.build.built_at, lang)}</dd>
        <dt>{t('data.countsLabel')}</dt>
        <dd>
          {t('data.counts', {
            series: formatNumber(manifest.counts.series, lang),
            geographies: formatNumber(manifest.counts.geographies, lang),
            observations: formatNumber(manifest.counts.observations, lang),
          })}
        </dd>
      </dl>
      <h3>{t('data.sourcesHeading')}</h3>
      <ul data-testid="as-of">
        {asOfDates(state.release).map((s) => (
          <li key={s.sourceReleaseId}>
            <strong>{t('data.sourceName', { name: sourceLabel(s, t) })}</strong> {t('data.sourceEdition', { edition: s.edition })},{' '}
            {t('data.sourceRetrieved', { date: formatDate(s.retrieved, lang) })}, {t('data.sourceLicence', { licence: s.licence })}
          </li>
        ))}
      </ul>
      <ReleaseChecksView release={state.release} />
    </section>
  );
}

/** Counts from the release's validation report, read when the reader opens them (R-GATE). */
function ReleaseChecksView({ release }: { release: LoadedRelease }) {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const result = useReleaseChecks(open);
  const n = (v: number) => formatNumber(v, lang);
  return (
    <details data-testid="release-checks" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t('data.checks.heading')}</summary>
      {result.status === 'loading' && <p role="status">{t('data.loading')}</p>}
      {result.status === 'error' && <StateMessage kind="error" role="status">{t(`data.errors.${result.error}`)}</StateMessage>}
      {result.checks && (
        <>
          <ul>
            <li data-testid="check-reconciliation">
              {result.checks.reconciliation
                ? t('data.checks.reconciliation', {
                    sampled: n(result.checks.reconciliation.sampled),
                    population: n(result.checks.reconciliation.population),
                    strata: n(result.checks.reconciliation.strata),
                    mismatches: n(result.checks.reconciliation.mismatches),
                  })
                : t('data.checks.noReconciliation')}
            </li>
            <li data-testid="check-derived">
              {result.checks.derived
                ? t('data.checks.derived', { checked: n(result.checks.derived.checked), series: n(result.checks.derived.series), mismatches: n(result.checks.derived.mismatches) })
                : t('data.checks.noDerived')}
            </li>
            <li data-testid="check-errors">{t('data.checks.errors', { errors: n(result.checks.errors) })}</li>
            <li data-testid="check-warnings">
              {result.checks.warnings.length > 0
                ? t('data.checks.warnings', { list: result.checks.warnings.map((w) => `${w.code} (${n(w.count)})`).join(', ') })
                : t('data.checks.noWarnings')}
            </li>
          </ul>
          <p>{t('data.checks.sampleNote')}</p>
          <p>
            <a href={`${release.root}${result.checks.path}`} download data-testid="check-report">
              {t('data.checks.report')}
            </a>
          </p>
        </>
      )}
    </details>
  );
}
