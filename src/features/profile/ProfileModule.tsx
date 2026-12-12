// Country profile (M2-11; R-PROF-01, R-PROF-02, P-PR-01 first). One area, from the link, across
// agriculture and food security without reselecting it: production and yield, key crops, livestock, land
// and inputs, farm structure, food security, diet cost, nutrition, and how much of the profile the release
// covers for the area. Each card is one series' latest value with its own period, unit, status, flags, and
// source; nothing is combined into a score. Trade (M3-10, ./ProfileTrade.tsx) shows one commodity at a time
// with its main suppliers; climate says when it arrives.
import { useMemo, useState } from 'react';
import { lowBandwidthOn, type Observation, type Series, type ViewState } from '@/core';
import { type LatestValue, type LoadedRelease, useLatestValues, useReleaseState } from '@/data';
import { compareNames, useLang } from '@/i18n';
import { isAreaType, saveDataRequested, ValueCard } from '@/ui';
import { coverage, keyCrops, profileCards, profileSections, type SectionKey } from './model';
import { ProfileTrade } from './ProfileTrade';

export interface ProfileProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function ProfileModule({ view, update }: ProfileProps) {
  const { release } = useReleaseState();
  if (!release) return null; // the shell reports loading and errors
  return <Profile release={release} view={view} update={update} />;
}

/** The module that maps a series: Food Security or Trade for their themes, else Agriculture. */
const moduleOf = (s: Series) => {
  const themes = s.themes ?? [];
  if (themes.some((t) => t.id.startsWith('food_security.'))) return 'food-security';
  return themes.some((t) => t.id.startsWith('trade.')) ? 'trade' : 'agriculture';
};

function Profile({ release, view, update }: ProfileProps & { release: LoadedRelease }) {
  const { t, lang } = useLang();
  const byName = compareNames(lang);
  const geoId = view.geography && release.geoById.has(view.geography) ? view.geography : null;
  const geography = geoId ? release.geoById.get(geoId) : undefined;
  const sections = useMemo(
    () => profileSections(release.series, (id) => release.seriesById.has(id), lang, compareNames(lang)),
    [release, lang],
  );
  const allIds = useMemo(() => sections.flatMap((s) => s.seriesIds), [sections]);
  // Low-bandwidth mode (P-SH-16): a series without a value in its newest shard is not looked for in
  // the older ones until the reader asks.
  const [earlierFor, setEarlierFor] = useState<string | null>(null);
  const holdOlder = lowBandwidthOn(view, saveDataRequested()) && earlierFor !== geoId;
  const latest = useLatestValues(allIds, geoId, holdOlder);
  const options = useMemo(() => {
    const all = [...release.geographies].sort((a, b) => byName(a.label[lang], b.label[lang]));
    return { areas: all.filter((g) => isAreaType(g)), groups: all.filter((g) => !isAreaType(g)) };
  }, [release, lang, byName]);

  const ready = (ids: readonly string[]) => ids.every((id) => latest.get(id)?.status !== 'loading');
  const observed = (ids: readonly string[]) => new Map<string, Observation | null>(ids.map((id) => [id, latest.get(id)?.observation ?? null]));
  const label = (id: string) => release.seriesById.get(id)?.label[lang] ?? id;

  const picker = (
    <label>
      {t('profile.areaLabel')}{' '}
      <select value={geoId ?? ''} onChange={(e) => update({ geography: e.target.value || null })} data-testid="profile-area">
        <option value="">{t('compare.choose')}</option>
        <optgroup label={t('indicator.filter.areas')}>
          {options.areas.map((g) => (
            <option key={g.geo_id} value={g.geo_id}>
              {g.label[lang]}
            </option>
          ))}
        </optgroup>
        <optgroup label={t('indicator.filter.aggregates')}>
          {options.groups.map((g) => (
            <option key={g.geo_id} value={g.geo_id}>
              {g.label[lang]}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );

  if (!geoId || !geography) {
    return (
      <div className="indicator" data-testid="profile">
        <p>{t('profile.intro')}</p>
        {picker}
        <p data-testid="profile-choose">{t('profile.chooseArea')}</p>
      </div>
    );
  }

  const loaded = ready(allIds);
  const held = allIds.filter((id) => latest.get(id)?.status === 'held');
  // Coverage needs every series' answer: a held series might still have a value in earlier years.
  const cover = loaded && held.length === 0 ? coverage(allIds, observed(allIds)) : null;
  return (
    <div className="indicator" data-testid="profile" aria-busy={!loaded}>
      <p>{t('profile.intro')}</p>
      {picker}
      <h2 data-testid="profile-heading">{geography.label[lang]}</h2>
      {!isAreaType(geography) && <p className="indicator__note">{t('profile.aggregate')}</p>}
      <p className="indicator__note">{t('profile.periodsNote')}</p>
      {loaded && held.length > 0 && (
        <div className="indicator__note" data-testid="profile-held">
          <p>{t('profile.held', { count: held.length, area: geography.label[lang] })}</p>
          <button type="button" onClick={() => setEarlierFor(geoId)} data-testid="load-earlier">
            {t('indicator.loadEarlier')}
          </button>
        </div>
      )}
      {sections.map((section) => (
        <ProfileSectionView
          key={section.key}
          sectionKey={section.key}
          ids={section.key === 'crops' ? (ready(section.seriesIds) ? keyCrops(section.seriesIds, observed(section.seriesIds), label) : null) : section.seriesIds}
          candidates={section.seriesIds}
          latest={latest}
          release={release}
          geoId={geoId}
          update={update}
        />
      ))}
      <ProfileTrade release={release} geoId={geoId} areaName={geography.label[lang]} holdOlder={holdOlder} update={update} />
      <section aria-labelledby="profile-coming" data-testid="profile-coming">
        <h2 id="profile-coming">{t('profile.comingHeading')}</h2>
        <ul className="value-cards">
          {(['climate'] as const).map((m) => (
            <li key={m}>
              <article className="value-card" data-testid={`coming-${m}`}>
                <h3 className="value-card__title">{t(`modules.${m}`)}</h3>
                <p>{t(`profile.coming.${m}`)}</p>
              </article>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="profile-coverage">
        <h2 id="profile-coverage">{t('profile.coverageHeading')}</h2>
        <p role="status" data-testid="profile-coverage">
          {cover ? t('profile.coverage', { ...cover, area: geography.label[lang] }) : loaded ? t('profile.coverageHeld') : t('data.loading')}
        </p>
      </section>
    </div>
  );
}

interface SectionProps {
  sectionKey: SectionKey;
  /** Series to show as cards; null while key crops are still being ranked. */
  ids: string[] | null;
  candidates: string[];
  latest: ReadonlyMap<string, LatestValue>;
  release: LoadedRelease;
  geoId: string;
  update: ProfileProps['update'];
}

function ProfileSectionView({ sectionKey, ids, candidates, latest, release, geoId, update }: SectionProps) {
  const { t, lang } = useLang();
  const headingId = `profile-${sectionKey}`;
  const status = (id: string) => latest.get(id)?.status;
  const cards = ids ? profileCards(ids, new Map(ids.map((id) => [id, latest.get(id)?.observation ?? null]))) : [];
  // Cards with a value; series the release has but with nothing for the area are listed in one line.
  // Held series (low-bandwidth mode) are in neither: the profile says how many are held.
  const shown = cards.filter((c) => c.observation !== null || status(c.seriesId) === 'loading' || status(c.seriesId) === 'error');
  const empty = cards.filter((c) => c.observation === null && status(c.seriesId) === 'ready').map((c) => release.seriesById.get(c.seriesId)?.label[lang] ?? c.seriesId);
  return (
    <section aria-labelledby={headingId} data-testid={`profile-section-${sectionKey}`}>
      <h2 id={headingId}>{t(`profile.sections.${sectionKey}.heading`)}</h2>
      {sectionKey === 'crops' && <p className="indicator__note">{t('profile.sections.crops.note', { n: candidates.length })}</p>}
      {sectionKey === 'livestock' && <p className="indicator__note">{t('profile.sections.livestock.note')}</p>}
      {candidates.length === 0 ? (
        <p data-testid="profile-section-status">{t('profile.notInRelease')}</p>
      ) : ids === null ? (
        <p role="status">{t('data.loading')}</p>
      ) : (
        <>
          {shown.length > 0 && (
            <ul className="value-cards">
              {shown.map((c) => {
                const series = release.seriesById.get(c.seriesId);
                if (!series) return null;
                return (
                  <li key={c.seriesId}>
                    <ValueCard series={series} release={release} geoId={geoId} latest={latest.get(c.seriesId)} noValue={t('profile.noValue')} showArea={false}>
                      <button
                        type="button"
                        onClick={() => update({ module: moduleOf(series), indicator: series.series_id, period: null, changeFrom: null })}
                      >
                        {t('profile.open', { module: t(`modules.${moduleOf(series)}`) })}
                      </button>
                    </ValueCard>
                  </li>
                );
              })}
            </ul>
          )}
          {sectionKey === 'crops' && shown.length === 0 && <p data-testid="profile-section-status">{t('profile.noCrops')}</p>}
          {empty.length > 0 && (
            <p className="indicator__note" data-testid="profile-section-empty">
              {t('profile.noValueFor', { names: empty.join('; ') })}
            </p>
          )}
        </>
      )}
    </section>
  );
}
