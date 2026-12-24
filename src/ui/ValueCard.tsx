// One published value with what it needs to be read (R-PROF-02): the value as published (a censored value
// keeps its comparator and bound), its own period, unit, status, flags, and source edition. Used by the
// headline cards (M2-10) and the country profile (M2-11). A card never merges two periods: each card is
// one observation of one series.
//
// Layout (UX-07): the value and its unit lead, as one line; the period and the status badge (with its flag
// letters) follow on one line; a short source line with the edition closes the card. Everything the card
// held before (area, period, unit, status, flags, source) stays, and the rest of the provenance (release,
// licence, citation) joins it, in a native <details> that works without JavaScript and opens for print.
import { type ReactNode, useEffect, useState } from 'react';
import { changeBetween, changeUnit, isKnownFlag, type ModuleId, type Observation, periodMismatch, type Series } from '@/core';
import type { LatestValue, LoadedRelease } from '@/data';
import { formatNumber, formatObservationValue, useLang } from '@/i18n';
import { Badge } from './Badge';
import { ModuleIcon } from './icons';
import { offersChange, seriesChangeRule } from './indicator/change';
import { Skeleton } from './Skeleton';
import './ui.css';
import { StateMessage } from './StateMessage';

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
  /**
   * An earlier observation of the same series and area, where the caller holds one. The card shows a change
   * only when it is comparable with the latest (same series, so same unit and basis; an earlier period of the
   * same kind; a number on both sides) and it is worked out by the change rule of `src/core`. Without it, no
   * change is shown.
   */
  earlier?: Observation | null;
  /** Shown under the facts, for example a button into the series' module. */
  children?: ReactNode;
}

/** The source of an observation as readers know it: "FAO FS, edition 2026-11-23". */
export function sourceText(release: LoadedRelease, o: Observation, t: ReturnType<typeof useLang>['t']): string {
  const s = release.sourceById.get(o.source_release_id);
  if (!s) return o.source_release_id;
  return t('valueCard.sourceText', { source: s.domain ? `${s.publisher} ${s.domain}` : s.publisher, edition: s.edition });
}

/**
 * The change from `earlier` to `latest`, or null when the two are not comparable. The arithmetic is
 * `changeBetween` of `src/core` with the series' own rule; a censored or missing value on either side
 * gives null (never a number made from a bound), and so does an earlier period that is not before the
 * latest or is a different kind of period.
 */
export function comparableChange(series: Series, release: LoadedRelease, latest: Observation, earlier: Observation | null | undefined): { value: number; from: string } | null {
  if (!earlier || !offersChange(series)) return null;
  if (earlier.series_id !== latest.series_id || earlier.geo_id !== latest.geo_id) return null;
  const a = release.periodById.get(earlier.period_id);
  const b = release.periodById.get(latest.period_id);
  if (!a || !b || a.start >= b.start || periodMismatch(a, b) === 'different_kind') return null;
  const value = changeBetween(earlier, latest, seriesChangeRule(series));
  return value === null ? null : { value, from: a.period_id };
}

/** True while the page is being printed (or shown with print styles): the provenance then opens by itself. */
export function usePrinting(): boolean {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.('print');
    const on = () => setPrinting(true);
    const off = () => setPrinting(false);
    const sync = () => setPrinting(query?.matches ?? false);
    window.addEventListener('beforeprint', on);
    window.addEventListener('afterprint', off);
    query?.addEventListener?.('change', sync);
    sync();
    return () => {
      window.removeEventListener('beforeprint', on);
      window.removeEventListener('afterprint', off);
      query?.removeEventListener?.('change', sync);
    };
  }, []);
  return printing;
}

export function ValueCard({ series, release, geoId, latest, noValue, level = 3, showArea = true, module, earlier, children }: ValueCardProps) {
  const { t, lang } = useLang();
  const printing = usePrinting();
  const [userOpen, setUserOpen] = useState(false);
  const Heading = level === 3 ? 'h3' : 'h4';
  const o = latest?.observation ?? null;
  const meaning = (code: string): string | null => (isKnownFlag(code) ? (t as unknown as (k: string) => string)(`catalogue.glossary.flags.${code}`) : null);
  const periodLabel = o ? (release.periodById.get(o.period_id)?.label[lang] ?? o.period_id) : '';
  const licence = o ? release.manifest.licences.find((l) => l.licence_id === series.licence_id) : undefined;
  const delta = o ? comparableChange(series, release, o, earlier) : null;
  const loading = latest?.status !== 'error' && (!latest || latest.status === 'loading');
  return (
    <article
      className={loading ? 'value-card value-card--loading' : 'value-card'}
      data-testid={`card-${series.series_id}`}
      data-module={module}
      aria-busy={loading || undefined}
      data-skeleton={loading ? 'card' : undefined}
    >
      {module && <ModuleTag module={module} />}
      <Heading className="value-card__title">{series.label[lang]}</Heading>
      {latest?.status === 'error' ? (
        <StateMessage kind="error" role="alert">{t('valueCard.error')}</StateMessage>
      ) : !latest || latest.status === 'loading' ? (
        <>
          <p role="status">{t('data.loading')}</p>
          <Skeleton lines={2} />
        </>
      ) : !o ? (
        <p data-testid="card-status">{noValue}</p>
      ) : (
        <>
          <p className="value-card__value">
            <span data-testid="card-value">{formatObservationValue(o, lang, series.unit.code === '%' ? '%' : '', { digits: series.display_precision })}</span>
            {series.unit.code !== '%' && (
              <>
                {' '}
                <span className="value-card__unit" data-testid="card-unit">
                  {series.unit.label[lang]}
                </span>
              </>
            )}
          </p>
          <p className="value-card__meta">
            <span data-testid="card-period">{periodLabel}</span>
            <Badge data-testid="card-flag">
              {t(`status.${o.status}`)}
              {o.flags.length > 0 ? ` (${t('valueCard.flags', { flags: o.flags.join(', ') })})` : ''}
            </Badge>
            {o.flags.map(
              (f) =>
                meaning(f) && (
                  <span key={f} className="visually-hidden">
                    {t('valueCard.flagMeaning', { flag: f, meaning: meaning(f) as string })}
                  </span>
                ),
            )}
          </p>
          {delta && (
            <p className="value-card__change" data-testid="card-change">
              {t('valueCard.change', {
                period: release.periodById.get(delta.from)?.label[lang] ?? delta.from,
                value: formatNumber(delta.value, lang, { digits: series.display_precision, signed: true }),
                unit: changeUnit(seriesChangeRule(series), series.unit.label[lang]),
              })}
            </p>
          )}
          <p className="value-card__source" data-testid="card-source">
            {sourceText(release, o, t)}
          </p>
          <details
            className="value-card__more"
            data-testid="card-details"
            open={userOpen || printing}
            onToggle={(e) => {
              if (!printing) setUserOpen(e.currentTarget.open);
            }}
          >
            <summary>{t('valueCard.more')}</summary>
            <dl className="value-card__facts">
              {showArea && (
                <>
                  <dt>{t('valueCard.area')}</dt>
                  <dd data-testid="card-area">{release.geoById.get(geoId)?.label[lang] ?? geoId}</dd>
                </>
              )}
              <dt>{t('valueCard.period')}</dt>
              <dd>{periodLabel}</dd>
              <dt>{t('valueCard.unit')}</dt>
              <dd>{series.unit.label[lang]}</dd>
              <dt>{t('valueCard.status')}</dt>
              <dd>{t(`status.${o.status}`)}</dd>
              {o.flags.length > 0 && (
                <>
                  <dt>{t('valueCard.flagsLabel')}</dt>
                  <dd data-testid="card-flags">{o.flags.map((f) => (meaning(f) ? t('valueCard.flagMeaning', { flag: f, meaning: meaning(f) as string }) : f)).join(' ')}</dd>
                </>
              )}
              <dt>{t('valueCard.source')}</dt>
              <dd data-testid="card-source-full">{sourceText(release, o, t)}</dd>
              <dt>{t('valueCard.release')}</dt>
              <dd data-testid="card-release">{release.manifest.release_id}</dd>
              <dt>{t('valueCard.licence')}</dt>
              <dd data-testid="card-licence">{licence?.licence ?? series.licence_id}</dd>
              <dt>{t('valueCard.citation')}</dt>
              <dd data-testid="card-citation">{series.citation}</dd>
            </dl>
          </details>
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
