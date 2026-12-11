// Food Security and Nutrition module (M2-07 first view, M2-08): its series by theme in the shared
// indicator view (three-year averages, censored values, confidence intervals and model bounds told
// apart, coverage), a note that the measures are never combined, and acute food insecurity (IPC/CH) as
// status and official links only. M2-09: the SDG 2 tracker, change since each baseline (P-FS-07). The view state comes from the shell as props (D-18).
import { useMemo } from 'react';
import type { ViewState } from '@/core';
import { type LoadedRelease, useReleaseState } from '@/data';
import { useLang } from '@/i18n';
import { chooseSeries, IndicatorView, moduleSeries } from '@/ui';
import { AcuteSection } from './AcuteSection';
import { SdgTracker } from './SdgTracker';

export interface FoodSecurityProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function FoodSecurityModule({ view, update }: FoodSecurityProps) {
  const { release } = useReleaseState();
  if (!release) return null; // the shell reports loading and errors
  return <FoodSecurity release={release} view={view} update={update} />;
}

function FoodSecurity({ release, view, update }: FoodSecurityProps & { release: LoadedRelease }) {
  const { t } = useLang();
  const options = useMemo(() => moduleSeries(release.series, 'food_security'), [release]);
  const series = chooseSeries(view.indicator, options, 'food_security');
  if (!series) return <p data-testid="food-security-empty">{t('foodSecurity.noSeries')}</p>;
  return (
    <div className="indicator" data-testid="food-security">
      <p>{t('foodSecurity.intro')}</p>
      <p data-testid="measures-note">{t('foodSecurity.measures')}</p>
      <IndicatorView module="food_security" release={release} series={series} options={options} view={view} update={update} />
      <SdgTracker release={release} view={view} update={update} />
      <AcuteSection series={release.series} />
    </div>
  );
}
