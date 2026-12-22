// One published value with what it needs to be read (R-PROF-02): the value as published (a censored value
// keeps its comparator and bound), its own period, unit, status, flags, and source edition. Used by the
// headline cards (M2-10) and the country profile (M2-11). A card never merges two periods: each card is
// one observation of one series.
import type { ReactNode } from 'react';
import type { ModuleId, Observation, Series } from '@/core';
import type { LatestValue, LoadedRelease } from '@/data';
import { formatObservationValue, useLang } from '@/i18n';
import { ModuleIcon } from './icons';
import { Skeleton } from './Skeleton';
import './ui.css';

export interface ValueCardProps {
  series: Series;
  release: LoadedRelease;
  geoId: string;
  latest: LatestValue | undefined;
  /** Text when the release has no observation of the area. */
  noValue: string;
  /** Heading level of the card title inside its section. */
  level?: 3 | 4;
  /** Name the area on the card (headline cards); off where the page already names it (profile). */
  showArea?: boolean;
  /** The module that maps this series: the card takes its accent and shows its icon and name. */
  module?: ModuleId;
  /** Shown under the facts, for example a button into the series' module. */
  children?: ReactNode;
}

/** The source of an observation as readers know it: "FAO FS, edition 2026-11-23". */
export function sourceText(release: LoadedRelease, o: Observation, t: ReturnType<typeof useLang>['t']): string {
  const s = release.sourceById.get(o.source_release_id);
  if (!s) return o.source_release_id;
  return t('valueCard.sourceText', { source: s.domain ? `${s.publisher} ${s.domain}` : s.publisher, edition: s.edition });
}

export function ValueCard({ series, release, geoId, latest, noValue, level = 3, showArea = true, module, children }: ValueCardProps) {
  const { t, lang } = useLang();
  const Heading = level === 3 ? 'h3' : 'h4';
  const o = latest?.observation ?? null;
  return (
    <article className="value-card" data-testid={`card-${series.series_id}`} data-module={module}>
      {module && <ModuleTag module={module} />}
      <Heading className="value-card__title">{series.label[lang]}</Heading>
      {latest?.status === 'error' ? (
        <p role="alert">{t('valueCard.error')}</p>
      ) : !latest || latest.status === 'loading' ? (
        <>
          <p role="status">{t('data.loading')}</p>
          <Skeleton lines={2} />
        </>
      ) : !o ? (
        <p data-testid="card-status">{noValue}</p>
      ) : (
        <>
          <p className="value-card__value" data-testid="card-value">
            {formatObservationValue(o, lang, series.unit.code === '%' ? '%' : '', { digits: series.display_precision })}
          </p>
          <dl className="value-card__facts">
            {showArea && (
              <>
                <dt>{t('valueCard.area')}</dt>
                <dd>{release.geoById.get(geoId)?.label[lang] ?? geoId}</dd>
              </>
            )}
            <dt>{t('valueCard.period')}</dt>
            <dd data-testid="card-period">{release.periodById.get(o.period_id)?.label[lang] ?? o.period_id}</dd>
            <dt>{t('valueCard.unit')}</dt>
            <dd>{series.unit.label[lang]}</dd>
            <dt>{t('valueCard.status')}</dt>
            <dd data-testid="card-flag">
              {t(`status.${o.status}`)}
              {o.flags.length > 0 ? ` (${t('valueCard.flags', { flags: o.flags.join(', ') })})` : ''}
            </dd>
            <dt>{t('valueCard.source')}</dt>
            <dd data-testid="card-source">{sourceText(release, o, t)}</dd>
          </dl>
        </>
      )}
      {children}
    </article>
  );
}

/** The module's icon beside its visible name, the line that goes with the card's accent. */
export function ModuleTag({ module }: { module: ModuleId }) {
  const { t } = useLang();
  return (
    <p className="value-card__module">
      <ModuleIcon module={module} />
      {t(`modules.${module}`)}
    </p>
  );
}
