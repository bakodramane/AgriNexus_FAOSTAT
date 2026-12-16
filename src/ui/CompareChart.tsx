// Lazy wrapper for the comparison chart (M2-10, P-AG-08): one line per area on one axis, so ECharts
// loads only when a comparison is shown.
import { Suspense } from 'react';
import { lazyModule } from './lazyModule';
import './ui.css';

export interface CompareLine {
  name: string;
  colour: string;
  /** One value per label; null is a gap, never zero. */
  values: readonly (number | null)[];
}

export interface CompareChartProps {
  labels: readonly string[];
  lines: readonly CompareLine[];
  formatValue: (value: number | null) => string;
  formatAxis: (value: number) => string;
  scheme: 'light' | 'dark';
}

const View = lazyModule(() => import('./CompareChartView'));

export function CompareChart(props: CompareChartProps & { loading: string }) {
  const { loading, ...rest } = props;
  return (
    <div className="trend-chart">
      <Suspense fallback={<p className="trend-chart__loading">{loading}</p>}>
        <View {...rest} />
      </Suspense>
    </div>
  );
}
