// World headline cards on the Overview (M2-10; P-FS-09, R-PROF-02): each card shows one published World
// value with its period, unit, status, flags, and source, and opens its series in its module. Cards with
// different periods stay apart: nothing is combined into one snapshot or score.
import type { ViewState } from '@/core';
import { useLatestValues, useReleaseState } from '@/data';
import { useLang } from '@/i18n';
import { ModuleTag, ValueCard, worldGeoId } from '@/ui';
import ApiSection from './ApiSection';
import { HEADLINES } from './headlines';

export interface OverviewProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

const IDS = HEADLINES.map((h) => h.seriesId);

export default function OverviewModule({ update }: OverviewProps) {
  const { release } = useReleaseState();
  const { t, lang } = useLang();
  const world = release ? worldGeoId((id) => release.geoById.has(id)) : null;
  const latest = useLatestValues(IDS, world);
  if (!release) return null; // the shell reports loading and errors
  return (
    <>
    <section
      aria-labelledby="headlines-heading"
      aria-busy={world !== null && HEADLINES.some((h) => release.seriesById.has(h.seriesId) && (latest.get(h.seriesId)?.status ?? 'loading') === 'loading')}
      className="headlines"
      data-testid="headlines"
    >
      <h2 id="headlines-heading">{t('overview.heading')}</h2>
      <p>{t('overview.intro')}</p>
      <ul className="headlines__cards">
        {HEADLINES.map((h) => {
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
                  <button
                    type="button"
                    onClick={() => update({ module: h.module, indicator: series.series_id, period: null, changeFrom: null })}
                    data-testid="headline-open"
                  >
                    {t('overview.open', { module: t(`modules.${h.module}`) })}
                  </button>
                </ValueCard>
              )}
            </li>
          );
        })}
      </ul>
    </section>
    <ApiSection />
    </>
  );
}
