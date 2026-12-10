// Overview of the loaded data release (R-REL-03): release id, build date, contents, and the as-of
// date of every source. Synthetic releases carry a visible warning (R-REL-05).
import { type AsOf, asOfDates, type ReleaseState } from '@/data';
import { formatDate, formatNumber, useLang } from '@/i18n';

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
  if (state.status === 'error') return <p role="status">{t(`data.errors.${state.error}`)}</p>;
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
    </section>
  );
}
