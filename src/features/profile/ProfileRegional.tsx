// Regional comparison section of the country profile (M5-04; R-PROF-04, R-DATA-12, P-PR-01).
// Compares the selected area side by side against one published regional or global aggregate from
// the release (`geo_type === 'aggregate'`). AgriNexus never averages country rates or sums countries
// into a region: every regional figure is a published aggregate, and each column keeps its own native
// reporting period, unit, status, flags, and source. Loaded only when the reader picks a region so
// initial profile loads keep reading a single area file.
import { useId } from 'react';
import type { Geography, Observation, Series } from '@/core';
import type { LatestValue, LoadedRelease } from '@/data';
import { formatObservationValue, useLang } from '@/i18n';
import { periodText, sourceText, StateMessage } from '@/ui';

interface ProfileRegionalProps {
  release: LoadedRelease;
  subject: Geography;
  comparisonIds: readonly string[];
  subjectLatest: ReadonlyMap<string, LatestValue>;
  aggregates: readonly Geography[];
  suggestedRegion: Geography | null;
  selectedRegionId: string | null;
  onSelectRegion: (geoId: string | null) => void;
  regionLatest: ReadonlyMap<string, LatestValue>;
}

function formatCell(obs: Observation | null, series: Series, lang: 'en' | 'fr', fallback: string): string {
  if (!obs) return fallback;
  const formatted = formatObservationValue(obs, lang, series.unit.code === '%' ? '%' : '', {
    digits: series.display_precision,
  });
  return series.unit.code === '%' || obs.status === 'missing' || obs.status === 'suppressed' || obs.status === 'not_applicable'
    ? formatted
    : `${formatted} ${series.unit.label[lang]}`;
}

export function ProfileRegional({
  release,
  subject,
  comparisonIds,
  subjectLatest,
  aggregates,
  suggestedRegion,
  selectedRegionId,
  onSelectRegion,
  regionLatest,
}: ProfileRegionalProps) {
  const { t, lang } = useLang();
  const captionId = useId();
  if (aggregates.length === 0 || comparisonIds.length === 0) return null;

  const selectedRegion = selectedRegionId ? aggregates.find((g) => g.geo_id === selectedRegionId) ?? null : null;
  const loading = selectedRegion !== null && comparisonIds.some((id) => regionLatest.get(id)?.status === 'loading');
  const allRegionError = selectedRegion !== null && !loading && comparisonIds.every((id) => regionLatest.get(id)?.status === 'error');
  const expSuffix = t('climate.experimentalSuffix');

  const rows = selectedRegion
    ? comparisonIds
        .map((id) => {
          const series = release.seriesById.get(id);
          if (!series) return null;
          const left = subjectLatest.get(id)?.observation ?? null;
          const right = regionLatest.get(id)?.observation ?? null;
          if (!left && !right) return null;
          return { series, left, right };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null)
    : [];

  return (
    <section aria-labelledby="profile-regional" data-testid="profile-section-regional" aria-busy={loading}>
      <h2 id="profile-regional">{t('profile.regional.heading')}</h2>
      <p className="indicator__note" data-testid="profile-regional-note">
        {t('profile.regional.note')}
      </p>
      <div className="profile__controls">
        <label>
          {t('profile.regional.selectLabel')}{' '}
          <select
            value={selectedRegion?.geo_id ?? ''}
            onChange={(e) => onSelectRegion(e.target.value || null)}
            data-testid="profile-region-select"
          >
            <option value="">{t('profile.regional.noneSelected')}</option>
            {aggregates.map((g) => (
              <option key={g.geo_id} value={g.geo_id}>
                {g.label[lang]}
              </option>
            ))}
          </select>
        </label>
        {!selectedRegion && suggestedRegion && (
          <button
            type="button"
            data-testid="profile-region-quick"
            onClick={() => onSelectRegion(suggestedRegion.geo_id)}
          >
            {t('profile.regional.quickCompare', { region: suggestedRegion.label[lang] })}
          </button>
        )}
        {selectedRegion && (
          <button type="button" data-testid="profile-region-clear" onClick={() => onSelectRegion(null)}>
            {t('profile.regional.clear')}
          </button>
        )}
      </div>

      {selectedRegion && loading && <p role="status">{t('data.loading')}</p>}
      {selectedRegion && allRegionError && <StateMessage kind="error" role="alert" data-testid="profile-regional-error">{t('valueCard.error')}</StateMessage>}
      {selectedRegion && !loading && !allRegionError && rows.length === 0 && (
        <p data-testid="profile-regional-empty">
          {t('profile.regional.empty', { area: subject.label[lang], region: selectedRegion.label[lang] })}
        </p>
      )}
      {selectedRegion && !loading && !allRegionError && rows.length > 0 && (
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={captionId}>
          <table data-testid="profile-regional-table" data-region={selectedRegion.geo_id}>
            <caption id={captionId}>
              {t('profile.regional.caption', { area: subject.label[lang], region: selectedRegion.label[lang] })}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t('profile.regional.columnIndicator')}</th>
                <th scope="col">{subject.label[lang]}</th>
                <th scope="col">{selectedRegion.label[lang]}</th>
                <th scope="col">{t('valueCard.source')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ series, left, right }) => {
                const leftPeriod = left ? release.periodById.get(left.period_id) : undefined;
                const rightPeriod = right ? release.periodById.get(right.period_id) : undefined;
                const periodsDiffer = Boolean(left && right && left.period_id !== right.period_id);
                const sample = left ?? right;
                const label = series.status === 'experimental' && !series.label[lang].endsWith(expSuffix)
                  ? `${series.label[lang]} ${expSuffix}`
                  : series.label[lang];
                return (
                  <tr key={series.series_id} data-series={series.series_id} data-periods-differ={periodsDiffer ? 'true' : 'false'}>
                    <th scope="row">
                      {label}
                      <br />
                      <small>{series.unit.label[lang]}</small>
                      {periodsDiffer && (
                        <>
                          <br />
                          <span className="indicator__status" data-testid="regional-periods-differ">
                            {t('profile.regional.differentPeriods')}
                          </span>
                        </>
                      )}
                    </th>
                    <td className="num">
                      {formatCell(left, series, lang, t('compare.notReported'))}
                      {left && (
                        <>
                          <br />
                          <small>
                            {[
                              leftPeriod ? periodText(leftPeriod, lang, t) : left.period_id,
                              t(`status.${left.status}`),
                              ...left.flags,
                            ].join(' · ')}
                          </small>
                        </>
                      )}
                    </td>
                    <td className="num">
                      {formatCell(right, series, lang, t('compare.notReported'))}
                      {right && (
                        <>
                          <br />
                          <small>
                            {[
                              rightPeriod ? periodText(rightPeriod, lang, t) : right.period_id,
                              t(`status.${right.status}`),
                              ...right.flags,
                            ].join(' · ')}
                          </small>
                        </>
                      )}
                    </td>
                    <td>{sample ? sourceText(release, sample, t) : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
