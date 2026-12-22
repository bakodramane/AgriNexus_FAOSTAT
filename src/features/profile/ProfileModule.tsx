// Country profile (M2-11; R-PROF-01, R-PROF-02, P-PR-01 first). One area, from the link, across
// agriculture and food security without reselecting it: production and yield, key crops, livestock, land
// and inputs, farm structure, food security, diet cost, nutrition, and how much of the profile the release
// covers for the area. Each card is one series' latest value with its own period, unit, status, flags, and
// source; nothing is combined into a score. Trade (M3-10, ./ProfileTrade.tsx) shows one commodity at a time
// with its main suppliers; climate and resources (M4-07, ./ProfileClimate.tsx) shows temperature, emissions
// by scope, water stress, irrigation, and land.
import { useCallback, useMemo, useState } from 'react';
import { buildViewMetadataJson, lowBandwidthOn, type Observation, pinnedShareHash, profileCsv, type ProfileCsvLoadState, type ProfileCsvRow, safeFileName, type Series, type SourceRelease, type ViewState } from '@/core';
import { type LatestValue, type LoadedRelease, useLatestValues, useReleaseState } from '@/data';
import { compareNames, DEVELOPER_NAME, LANGS, useLang } from '@/i18n';
import { downloadText, isAreaType, ReproducePanel, saveDataRequested, ValueCard } from '@/ui';
import { climateCardIds, coverage, keyCrops, profileCards, profileSections, regionalAggregates, regionalComparisonIds, type SectionKey, suggestedRegionId } from './model';
import { ProfileClimate } from './ProfileClimate';
import { ProfileRegional } from './ProfileRegional';
import { ProfileTrade } from './ProfileTrade';
import './profile.css';

export interface ProfileProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function ProfileModule({ view, update }: ProfileProps) {
  const { release } = useReleaseState();
  if (!release) return null; // the shell reports loading and errors
  return <Profile release={release} view={view} update={update} />;
}

/** The module that maps a series: Food Security, Trade, or Agriculture first, else Climate. */
const moduleOf = (s: Series) => {
  const themes = s.themes ?? [];
  if (themes.some((t) => t.id.startsWith('food_security.'))) return 'food-security';
  if (themes.some((t) => t.id.startsWith('trade.'))) return 'trade';
  if (themes.some((t) => t.id.startsWith('agriculture.'))) return 'agriculture';
  return themes.some((t) => t.id.startsWith('climate.')) ? 'climate' : 'agriculture';
};

function Profile({ release, view, update }: ProfileProps & { release: LoadedRelease }) {
  const { t, lang, fixedT } = useLang();
  const byName = compareNames(lang);
  const geoId = view.geography && release.geoById.has(view.geography) ? view.geography : null;
  const geography = geoId ? release.geoById.get(geoId) : undefined;
  const sections = useMemo(
    () => profileSections(release.series, (id) => release.seriesById.has(id), lang, compareNames(lang)),
    [release, lang],
  );
  const allIds = useMemo(() => sections.flatMap((s) => s.seriesIds), [sections]);
  const climateIds = useMemo(() => climateCardIds((id) => release.seriesById.has(id)), [release]);
  const [tradeCardList, setTradeCardList] = useState<string[]>([]);
  const onActiveTradeCards = useCallback((ids: string[]) => setTradeCardList(ids), []);
  // Low-bandwidth mode (P-SH-16): a series without a value in its newest shard is not looked for in
  // the older ones until the reader asks.
  const [earlierFor, setEarlierFor] = useState<string | null>(null);
  const holdOlder = lowBandwidthOn(view, saveDataRequested()) && earlierFor !== geoId;
  const latest = useLatestValues(allIds, geoId, holdOlder);
  const climateLatest = useLatestValues(climateIds, geoId, holdOlder);
  const tradeLatest = useLatestValues(tradeCardList, geoId, holdOlder);

  // Regional comparison (M5-04; R-PROF-04, R-DATA-12): loaded only once the reader selects a published aggregate.
  const aggregates = useMemo(() => regionalAggregates(release.geographies, lang, compareNames(lang)), [release, lang]);
  const comparisonIds = useMemo(() => regionalComparisonIds((id) => release.seriesById.has(id)), [release]);
  const [regionSelection, setRegionSelection] = useState<{ forGeo: string | null; regionId: string | null }>({ forGeo: null, regionId: null });
  const selectedRegionId = regionSelection.forGeo === geoId ? regionSelection.regionId : null;
  const onSelectRegion = (regionId: string | null) => setRegionSelection({ forGeo: geoId, regionId });
  const regionLatest = useLatestValues(selectedRegionId ? comparisonIds : [], selectedRegionId, holdOlder);
  const suggestedRegion = useMemo(() => {
    if (!geography || !isAreaType(geography)) return null;
    const id = suggestedRegionId(geography, aggregates);
    return id ? aggregates.find((g) => g.geo_id === id) ?? null : null;
  }, [geography, aggregates]);

  const options = useMemo(() => {
    const all = [...release.geographies].sort((a, b) => byName(a.label[lang], b.label[lang]));
    return { areas: all.filter((g) => isAreaType(g)), groups: all.filter((g) => !isAreaType(g)) };
  }, [release, lang, byName]);

  const ready = (ids: readonly string[]) => ids.every((id) => latest.get(id)?.status !== 'loading');
  const observed = (ids: readonly string[]) => new Map<string, Observation | null>(ids.map((id) => [id, latest.get(id)?.observation ?? null]));
  const label = (id: string) => release.seriesById.get(id)?.label[lang] ?? id;

  const picker = (
    <label className="profile__picker">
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
  const climateLoaded = climateIds.every((id) => climateLatest.get(id)?.status !== 'loading');
  const tradeLoaded = tradeCardList.every((id) => tradeLatest.get(id)?.status !== 'loading');
  const regionLoaded = !selectedRegionId || comparisonIds.every((id) => regionLatest.get(id)?.status !== 'loading');
  const exportReady = loaded && climateLoaded && tradeLoaded && regionLoaded;
  const held = allIds.filter((id) => latest.get(id)?.status === 'held');
  // Coverage needs every series' answer: a held series might still have a value in earlier years.
  const cover = loaded && held.length === 0 ? coverage(allIds, observed(allIds)) : null;

  const subjectLatestAll = new Map<string, LatestValue>([
    ...latest,
    ...climateLatest,
    ...tradeLatest,
  ]);

  const loadStateOf = (v: LatestValue | undefined): ProfileCsvLoadState => {
    if (v?.status === 'error') return 'error';
    if (v?.status === 'held') return 'held';
    return 'ready';
  };

  const hasExportError =
    allIds.some((id) => latest.get(id)?.status === 'error') ||
    tradeCardList.some((id) => tradeLatest.get(id)?.status === 'error') ||
    climateIds.some((id) => climateLatest.get(id)?.status === 'error') ||
    (selectedRegionId !== null && comparisonIds.some((id) => regionLatest.get(id)?.status === 'error'));

  // Deduplicated source releases cited across the loaded profile observations (for the source-cited print brief).
  const briefSources: SourceRelease[] = (() => {
    const seen = new Map<string, SourceRelease>();
    for (const v of [...subjectLatestAll.values(), ...regionLatest.values()]) {
      const sid = v.observation?.source_release_id;
      if (!sid || seen.has(sid)) continue;
      const src = release.sourceById.get(sid);
      if (src) seen.set(sid, src);
    }
    return [...seen.values()].sort((a, b) => a.source_release_id.localeCompare(b.source_release_id));
  })();

  const downloadProfileCsv = () => {
    const rows: ProfileCsvRow[] = [];
    const pushRow = (
      section: string,
      role: 'subject' | 'regional_aggregate',
      seriesId: string,
      geo: typeof geography,
      value: LatestValue | undefined,
      periodsDiffer: boolean | null = null,
    ) => {
      const series = release.seriesById.get(seriesId);
      if (!series) return;
      const loadState = loadStateOf(value);
      const obs = loadState === 'ready' ? (value?.observation ?? null) : null;
      const period = obs ? (release.periodById.get(obs.period_id) ?? null) : null;
      const source = obs ? (release.sourceById.get(obs.source_release_id) ?? null) : null;
      rows.push({ section, role, loadState, periodsDiffer, series, geography: geo, observation: obs, period, source });
    };
    for (const section of sections) {
      const ids = section.key === 'crops'
        ? (section.seriesIds.some((id) => latest.get(id)?.status === 'error' || latest.get(id)?.status === 'held')
            ? section.seriesIds
            : keyCrops(section.seriesIds, observed(section.seriesIds), label))
        : section.seriesIds;
      for (const id of ids) pushRow(section.key, 'subject', id, geography, latest.get(id));
    }
    for (const id of tradeCardList) pushRow('trade', 'subject', id, geography, tradeLatest.get(id));
    for (const id of climateIds) pushRow('climate', 'subject', id, geography, climateLatest.get(id));
    const regionGeo = selectedRegionId ? release.geoById.get(selectedRegionId) : undefined;
    if (regionGeo) {
      for (const id of comparisonIds) {
        const regVal = regionLatest.get(id);
        const subVal = subjectLatestAll.get(id);
        const regState = loadStateOf(regVal);
        const subObs = loadStateOf(subVal) === 'ready' ? (subVal?.observation ?? null) : null;
        const regObs = regState === 'ready' ? (regVal?.observation ?? null) : null;
        if (regState !== 'ready' || regObs || subObs) {
          const periodsDiffer = subObs && regObs ? subObs.period_id !== regObs.period_id : null;
          pushRow('regional_comparison', 'regional_aggregate', id, regionGeo, regVal, periodsDiffer);
        }
      }
    }
    const csv = profileCsv({ releaseId: release.pointer.release_id, rows, lang });
    const suffix = release.manifest.synthetic ? '_SYNTHETIC' : '';
    const file = `${safeFileName(`${release.pointer.release_id}_${geography.geo_id}_profile${suffix}`)}.csv`;
    downloadText(file, csv, 'text/csv;charset=utf-8');
  };

  const profileSeriesList: Series[] = [...new Set([...allIds, ...tradeCardList, ...climateIds])]
    .map((id) => release.seriesById.get(id))
    .filter((s): s is Series => Boolean(s));

  const downloadProfileMetadata = () => {
    const disclaimer = Object.fromEntries(LANGS.map((l) => [l, fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })])) as { en: string; fr: string };
    const meta = buildViewMetadataJson({
      viewType: 'country_profile',
      release: { manifest: release.manifest, manifestSha256: release.pointer.manifest_sha256 },
      shareHash: pinnedShareHash(view, release.pointer.release_id),
      series: profileSeriesList,
      sources: briefSources,
      filters: {
        geography: geography.geo_id,
        regional_aggregate: selectedRegionId,
        low_bandwidth: holdOlder,
      },
      transformations: ['per_series_latest_value_without_period_merging', ...(selectedRegionId ? ['published_regional_aggregate_comparison'] : [])],
      disclaimer,
      exportedAt: new Date().toISOString(),
    });
    const suffix = release.manifest.synthetic ? '_SYNTHETIC' : '';
    const file = `${safeFileName(`${release.pointer.release_id}_${geography.geo_id}_profile_metadata${suffix}`)}.json`;
    downloadText(file, `${JSON.stringify(meta, null, 2)}\n`, 'application/json');
  };

  const geoCodes = [
    geography.iso3 ? `ISO3: ${geography.iso3}` : null,
    geography.m49 ? `M49: ${geography.m49}` : null,
    geography.geo_id,
  ].filter(Boolean).join(' · ');

  return (
    <div className="indicator" data-testid="profile" aria-busy={!loaded}>
      <p className="profile__controls">{t('profile.intro')}</p>
      {picker}
      <header className="profile__brief-header" data-testid="profile-brief-header">
        <h2 data-testid="profile-heading">{geography.label[lang]}</h2>
        <p className="profile__brief-meta">
          <span>{geoCodes}</span>
          <span>{t('profile.brief.release', { release: release.pointer.release_id })}</span>
        </p>
        <p className="profile__brief-disclaimer" data-testid="profile-brief-disclaimer">
          {t('disclaimer.text', { developer: DEVELOPER_NAME })}
        </p>
      </header>
      <div className="profile__actions" data-testid="profile-actions">
        <button
          type="button"
          data-testid="download-profile-csv"
          disabled={!exportReady}
          aria-describedby={hasExportError ? 'profile-csv-error-note' : undefined}
          onClick={downloadProfileCsv}
        >
          {t('profile.brief.downloadCsv')}
        </button>
        <button
          type="button"
          data-testid="download-profile-metadata"
          disabled={!exportReady}
          onClick={downloadProfileMetadata}
        >
          {t('reproduce.downloadMetadataJson')}
        </button>
        <button type="button" data-testid="print-profile" onClick={() => window.print()}>
          {t('profile.brief.print')}
        </button>
        {hasExportError && (
          <p id="profile-csv-error-note" role="status" className="indicator__note" data-testid="profile-csv-error-note">
            {t('profile.brief.csvLoadErrorNote')}
          </p>
        )}
      </div>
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
      <ProfileTrade
        release={release}
        geoId={geoId}
        areaName={geography.label[lang]}
        holdOlder={holdOlder}
        update={update}
        onActiveTradeCards={onActiveTradeCards}
      />
      <ProfileClimate release={release} geoId={geoId} holdOlder={holdOlder} update={update} />
      {isAreaType(geography) && (
        <ProfileRegional
          release={release}
          subject={geography}
          comparisonIds={comparisonIds}
          subjectLatest={subjectLatestAll}
          aggregates={aggregates}
          suggestedRegion={suggestedRegion}
          selectedRegionId={selectedRegionId}
          onSelectRegion={onSelectRegion}
          regionLatest={regionLatest}
        />
      )}
      <section aria-labelledby="profile-coverage">
        <h2 id="profile-coverage">{t('profile.coverageHeading')}</h2>
        <p role="status" data-testid="profile-coverage">
          {cover ? t('profile.coverage', { ...cover, area: geography.label[lang] }) : loaded ? t('profile.coverageHeld') : t('data.loading')}
        </p>
      </section>
      <footer className="profile__brief-footer" data-testid="profile-brief-footer">
        <h3>{t('profile.brief.sourcesHeading')}</h3>
        <p>{t('profile.brief.releaseCitation', { release: release.pointer.release_id })}</p>
        {briefSources.length > 0 && (
          <ul className="profile__brief-citations" data-testid="profile-brief-citations">
            {briefSources.map((src) => (
              <li key={src.source_release_id}>
                {src.publisher}
                {src.domain ? ` ${src.domain}` : ''}, {t('profile.brief.edition', { edition: src.edition })} ({src.licence_id})
              </li>
            ))}
          </ul>
        )}
        <p data-testid="profile-brief-boundary">{release.manifest.disclaimer[lang]}</p>
        <p>{t('profile.brief.noScores')}</p>
      </footer>
      <ReproducePanel
        release={release}
        view={view}
        update={update}
        seriesList={profileSeriesList}
        observedSourceIds={new Set(briefSources.map((s) => s.source_release_id))}
        extraNote={hasExportError ? t('profile.brief.csvLoadErrorNote') : null}
        downloads={[
          { id: 'profile-csv', label: t('profile.brief.downloadCsv'), disabled: !exportReady, onClick: downloadProfileCsv },
          { id: 'profile-metadata-json', label: t('reproduce.downloadMetadataJson'), disabled: !exportReady, onClick: downloadProfileMetadata },
        ]}
      />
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
                    <ValueCard series={series} release={release} geoId={geoId} latest={latest.get(c.seriesId)} noValue={t('profile.noValue')} showArea={false} module={moduleOf(series)}>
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
