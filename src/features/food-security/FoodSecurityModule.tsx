// Food Security and Nutrition module, first view (M2-07): its series by theme in the shared indicator
// view, so a three-year average, a censored value, and a confidence interval show as they will in the
// full module (M2-08). The view state comes from the shell as props (D-18).
import { useMemo } from 'react';
import type { ViewState } from '@/core';
import { type LoadedRelease, useReleaseState } from '@/data';
import { useLang } from '@/i18n';
import { chooseSeries, IndicatorView, moduleSeries } from '@/ui';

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
      <IndicatorView module="food_security" release={release} series={series} options={options} view={view} update={update} />
    </div>
  );
}
