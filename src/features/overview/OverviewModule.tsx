// The map-first home (UX-06, D-150), still the Overview route. The default cereal production map fills the
// first screen; the five World headline cards (M2-10; P-FS-09, R-PROF-02) sit in its side panel, each with its
// own period, unit, status, flags, and source, and open their series in their module. Cards with different
// periods stay apart: nothing is combined into one snapshot or score. Four guided cards and the FAOSTAT API
// section follow, both visible.
import { useState } from 'react';
import type { ViewState } from '@/core';
import { useLatestValues, useReleaseState } from '@/data';
import { useLang } from '@/i18n';
import { ModuleTag, usePrinting, ValueCard, worldGeoId } from '@/ui';
import ApiSection from './ApiSection';
import HomeCards from './HomeCards';
import HomeMap from './HomeMap';
import { HEADLINES, HEADLINES_SHOWN, HOME_MAP_SERIES_ID } from './headlines';
import './home.css';

export interface OverviewProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

const IDS = HEADLINES.map((h) => h.seriesId);

export default function OverviewModule({ view, update }: OverviewProps) {
  const { release } = useReleaseState();
  const { t, lang } = useLang();
  const world = release ? worldGeoId((id) => release.geoById.has(id)) : null;
  const latest = useLatestValues(IDS, world);
  const printing = usePrinting();
  const [moreOpen, setMoreOpen] = useState(false);
  if (!release) return null; // the shell reports loading and errors
  const list = HEADLINES.slice(0, HEADLINES_SHOWN);
  const rest = HEADLINES.slice(HEADLINES_SHOWN);
  const headlines = (
    <div
      role="group"
      aria-labelledby="headlines-heading"
      aria-busy={world !== null && HEADLINES.some((h) => release.seriesById.has(h.seriesId) && (latest.get(h.seriesId)?.status ?? 'loading') === 'loading')}
      className="headlines"
      data-testid="headlines"
    >
      <h2 id="headlines-heading">{t('overview.heading')}</h2>
      <p>{t('overview.intro')}</p>
      <ul className="headlines__cards">
        {list.map((h) => {
          const series = release.seriesById.get(h.seriesId);
          return (
            <li key={h.key} data-testid={`headline-${h.key}`}>
              {!series ? (
                <article className="value-card" data-module={h.module}>
                  <ModuleTag module={h.module} />
                  <h3 className="value-card__title">{t(`overview.names.${h.key}`)}</h3>
                  <p data-testid="card-status">{t('overview.notInRelease')}</p>
                </article>
              ) : !world ? (
                <article className="value-card" data-module={h.module}>
                  <ModuleTag module={h.module} />
                  <h3 className="value-card__title">{series.label[lang]}</h3>
                  <p data-testid="card-status">{t('overview.noWorld')}</p>
                </article>
              ) : (
                <ValueCard series={series} release={release} geoId={world} latest={latest.get(h.seriesId)} noValue={t('overview.noWorldValue')} module={h.module}>
                  <button type="button" onClick={() => update({ module: h.module, indicator: series.series_id, period: null, changeFrom: null })} data-testid="headline-open">
                    {t('overview.open', { module: t(`modules.${h.module}`) })}
                  </button>
                </ValueCard>
              )}
            </li>
          );
        })}
      </ul>
      <details
        className="headlines__more"
        data-testid="headlines-more"
        open={printing || moreOpen}
        onToggle={(e) => {
          if (!printing) setMoreOpen(e.currentTarget.open);
        }}
      >
        <summary>{t('overview.moreHeadlines', { count: HEADLINES.length - HEADLINES_SHOWN })}</summary>
        <ul className="headlines__cards">
          {rest.map((h) => {
            const series = release.seriesById.get(h.seriesId);
            return (
              <li key={h.key} data-testid={`headline-${h.key}`}>
                {!series ? (
                  <article className="value-card" data-module={h.module}>
                    <ModuleTag module={h.module} />
                    <h3 className="value-card__title">{t(`overview.names.${h.key}`)}</h3>
                    <p data-testid="card-status">{t('overview.notInRelease')}</p>
                  </article>
                ) : !world ? (
                  <article className="value-card" data-module={h.module}>
                    <ModuleTag module={h.module} />
                    <h3 className="value-card__title">{series.label[lang]}</h3>
                    <p data-testid="card-status">{t('overview.noWorld')}</p>
                  </article>
                ) : (
                  <ValueCard series={series} release={release} geoId={world} latest={latest.get(h.seriesId)} noValue={t('overview.noWorldValue')} module={h.module}>
                    <button type="button" onClick={() => update({ module: h.module, indicator: series.series_id, period: null, changeFrom: null })} data-testid="headline-open">
                      {t('overview.open', { module: t(`modules.${h.module}`) })}
                    </button>
                  </ValueCard>
                )}
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );
  return (
    <div className="home" data-testid="home">
      <div className="home__workspace">
        <HomeMap
          release={release}
          seriesId={HOME_MAP_SERIES_ID}
          view={view}
          update={update}
          panel={({ legend, area, notes }) => (
            <>
              <div className="home__panel" data-testid="home-panel">
                {legend}
                {area}
                {headlines}
              </div>
              <div className="home__under">
                {notes && <div className="home__notes">{notes}</div>}
                <HomeCards view={view} />
              </div>
            </>
          )}
        />
      </div>
      <ApiSection />
    </div>
  );
}
