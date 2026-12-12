// Agriculture module (R-MOD-01; P-AG-01 to P-AG-07): crops, livestock, land use, inputs, farm
// structure, and their derived series, shown with the shared indicator view (M2-07). The module chooses
// its series by theme; the view does the rest. Below it, a production series links to the same commodity's
// trade (crop thread, M3-10). The view state comes from the shell as props (D-18).
import { useMemo } from 'react';
import type { ViewState } from '@/core';
import { type LoadedRelease, useReleaseState } from '@/data';
import { useLang } from '@/i18n';
import { chooseSeries, CommodityThread, IndicatorView, moduleSeries } from '@/ui';

export interface AgricultureProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function AgricultureModule({ view, update }: AgricultureProps) {
  const { release } = useReleaseState();
  if (!release) return null; // the shell reports loading and errors
  return <Agriculture release={release} view={view} update={update} />;
}

function Agriculture({ release, view, update }: AgricultureProps & { release: LoadedRelease }) {
  const { t } = useLang();
  const options = useMemo(() => moduleSeries(release.series, 'agriculture'), [release]);
  const series = chooseSeries(view.indicator, options, 'agriculture');
  if (!series) return <p data-testid="agriculture-empty">{t('agriculture.noSeries')}</p>;
  return (
    <div className="indicator" data-testid="agriculture">
      <p>{t('agriculture.intro')}</p>
      <IndicatorView module="agriculture" release={release} series={series} options={options} view={view} update={update} />
      {series.series_id.includes('.qcl.') && <CommodityThread release={release} series={series} from="agriculture" update={update} />}
    </div>
  );
}
