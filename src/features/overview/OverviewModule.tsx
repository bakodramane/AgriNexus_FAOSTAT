// World headline cards on the Overview (M2-10; P-FS-09, R-PROF-02): each card shows one published World
// value with its period, unit, status, flags, and source, and opens its series in its module. Cards with
// different periods stay apart: nothing is combined into one snapshot or score.
import type { Observation, Period, Series, ViewState } from '@/core';
import { type LoadedRelease, useReleaseState, useSeries } from '@/data';
import { formatObservationValue, useLang } from '@/i18n';
import { latestObservation, worldGeoId } from '@/ui';
import { type Headline, HEADLINES } from './headlines';

export interface OverviewProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function OverviewModule({ update }: OverviewProps) {
  const { release } = useReleaseState();
  const { t, lang } = useLang();
  if (!release) return null; // the shell reports loading and errors
  const world = worldGeoId((id) => release.geoById.has(id));
  return (
    <section aria-labelledby="headlines-heading" className="headlines" data-testid="headlines">
      <h2 id="headlines-heading">{t('overview.heading')}</h2>
      <p>{t('overview.intro')}</p>
      <ul className="headlines__cards">
        {HEADLINES.map((h) => {
          const series = release.seriesById.get(h.seriesId);
          return (
            <li key={h.key} className="headlines__card" data-testid={`headline-${h.key}`}>
              {!series ? (
                <>
                  <h3>{t(`overview.names.${h.key}`)}</h3>
                  <p data-testid="headline-status">{t('overview.notInRelease')}</p>
                </>
              ) : !world ? (
                <>
                  <h3>{series.label[lang]}</h3>
                  <p data-testid="headline-status">{t('overview.noWorld')}</p>
                </>
              ) : (
                <Card headline={h} series={series} release={release} world={world} update={update} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface CardProps {
  headline: Headline;
  series: Series;
  release: LoadedRelease;
  world: string;
  update: OverviewProps['update'];
}

function Card({ headline, series, release, world, update }: CardProps) {
  const { t, lang } = useLang();
  // The newest shard holds the latest World value; older shards load only if it has none.
  const { status, observation } = useSeriesLatest(series.series_id, world);
  const unitCode = series.unit.code === '%' ? '%' : '';
  const source = observation ? release.sourceById.get(observation.source_release_id) : undefined;
  return (
    <>
      <h3>{series.label[lang]}</h3>
      {status === 'error' ? (
        <p role="alert">{t('overview.error')}</p>
      ) : status === 'loading' ? (
        <p role="status">{t('data.loading')}</p>
      ) : !observation ? (
        <p data-testid="headline-status">{t('overview.noWorldValue')}</p>
      ) : (
        <>
          <p className="headlines__value" data-testid="headline-value">
            {formatObservationValue(observation, lang, unitCode, { digits: series.display_precision })}
          </p>
          <dl className="headlines__facts">
            <dt>{t('overview.facts.area')}</dt>
            <dd>{release.geoById.get(world)?.label[lang] ?? world}</dd>
            <dt>{t('overview.facts.period')}</dt>
            <dd data-testid="headline-period">{release.periodById.get(observation.period_id)?.label[lang] ?? observation.period_id}</dd>
            <dt>{t('overview.facts.unit')}</dt>
            <dd>{series.unit.label[lang]}</dd>
            <dt>{t('overview.facts.status')}</dt>
            <dd data-testid="headline-flag">
              {t(`status.${observation.status}`)}
              {observation.flags.length > 0 ? ` (${t('overview.flags', { flags: observation.flags.join(', ') })})` : ''}
            </dd>
            <dt>{t('overview.facts.source')}</dt>
            <dd data-testid="headline-source">
              {source
                ? t('overview.source', { source: source.domain ? `${source.publisher} ${source.domain}` : source.publisher, edition: source.edition })
                : observation.source_release_id}
            </dd>
          </dl>
        </>
      )}
      <button type="button" onClick={() => update({ module: headline.module, indicator: series.series_id, period: null, changeFrom: null })} data-testid="headline-open">
        {t('overview.open', { module: t(`modules.${headline.module}`) })}
      </button>
    </>
  );
}

type Latest = { status: 'loading' | 'error' | 'ready'; observation: Observation | null };

/** The World's latest observation, from the newest shard alone when it has one (R-PERF). */
function useSeriesLatest(seriesId: string, world: string): Latest {
  const { release } = useReleaseState();
  // Older shards stay held until the newest one is in and shows no World value.
  const probe = useSeries(seriesId, undefined, undefined, { newestFirst: true, holdOlder: true });
  const periodById: ReadonlyMap<string, Period> = release?.periodById ?? new Map();
  const fromNewest = probe.observations ? latestObservation(probe.observations, world, periodById) : null;
  const needOlder = probe.status === 'partial' && fromNewest === null;
  const all = useSeries(needOlder ? seriesId : null);
  if (probe.status === 'error' || all.status === 'error') return { status: 'error', observation: null };
  if (fromNewest) return { status: 'ready', observation: fromNewest };
  if (probe.status === 'ready') return { status: 'ready', observation: null };
  if (all.status === 'ready' && all.observations) return { status: 'ready', observation: latestObservation(all.observations, world, periodById) };
  return { status: 'loading', observation: null };
}
