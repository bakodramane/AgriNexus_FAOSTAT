// Profile climate and resources section (M4-07; R-PROF-01, R-PROF-02, P-PR-01): temperature change,
// emissions by scope (farm gate and agrifood systems as separate cards, never added), water stress,
// irrigation, and land including experimental MODIS land cover. Each card shows its own latest period
// (with December–November periods shown by their November end year, D-113), status, flags, and method
// metadata (baseline, scope, GWP basis, experimental label). Missing is not zero.
import { useMemo } from 'react';
import type { Series, ViewState } from '@/core';
import { type LoadedRelease, useLatestValues } from '@/data';
import { useLang } from '@/i18n';
import { ClimateMethod, ValueCard } from '@/ui';
import { climateCardIds } from './model';

interface Props {
  release: LoadedRelease;
  geoId: string;
  holdOlder: boolean;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export function ProfileClimate({ release, geoId, holdOlder, update }: Props) {
  const { t } = useLang();
  const cardIds = useMemo(() => climateCardIds((id) => release.seriesById.has(id)), [release]);
  const cards = useLatestValues(cardIds, geoId, holdOlder);
  const hasScopes = cardIds.some((id) => Boolean(release.seriesById.get(id)?.emissions_scope));
  const loading = cardIds.some((id) => cards.get(id)?.status === 'loading');

  return (
    <section aria-labelledby="profile-climate" data-testid="profile-section-climate" aria-busy={loading}>
      <h2 id="profile-climate">{t('profile.climate.heading')}</h2>
      <p className="indicator__note">{t('profile.climate.intro')}</p>
      {cardIds.length === 0 ? (
        <p data-testid="profile-climate-none">{t('profile.climate.none')}</p>
      ) : (
        <>
          <ul className="value-cards">
            {cardIds.map((id) => {
              const series = release.seriesById.get(id) as Series;
              return (
                <li key={id}>
                  <ValueCard series={series} release={release} geoId={geoId} latest={cards.get(id)} noValue={t('profile.noValue')} showArea={false} module="climate">
                    {series.status === 'experimental' && (
                      <p className="indicator__note" data-testid="climate-experimental">
                        {t('climate.experimental')}
                      </p>
                    )}
                    <ClimateMethod series={series} />
                    <button type="button" onClick={() => update({ module: 'climate', indicator: id, period: null, changeFrom: null })}>
                      {t('profile.open', { module: t('modules.climate') })}
                    </button>
                  </ValueCard>
                </li>
              );
            })}
          </ul>
          {hasScopes && (
            <p className="indicator__note" data-testid="profile-climate-scopes">
              {t('climate.overlappingScopes')}
            </p>
          )}
        </>
      )}
    </section>
  );
}
