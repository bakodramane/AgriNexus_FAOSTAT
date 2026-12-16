// Lazy wrapper for the trend chart, so ECharts loads only when a trend is shown.
import { Suspense } from 'react';
import { lazyModule } from './lazyModule';
import './ui.css';

export interface TrendPoint {
  /** Period label on the axis. */
  label: string;
  /** The number to plot, or null for a gap. */
  value: number | null;
  /** Both bounds as numbers, drawn as a band behind the line (M2-07); absent or null for none. */
  band?: { lower: number; upper: number } | null;
}

export interface TrendChartProps {
  points: readonly TrendPoint[];
  /** Tooltip text for a point (value with its status, or the reason there is none). */
  formatValue: (point: TrendPoint) => string;
  formatAxis: (value: number) => string;
  scheme: 'light' | 'dark';
}

const View = lazyModule(() => import('./TrendChartView'));

export function TrendChart(props: TrendChartProps & { loading: string }) {
  const { loading, ...rest } = props;
  return (
    <div className="trend-chart">
      <Suspense fallback={<p className="trend-chart__loading">{loading}</p>}>
        <View {...rest} />
      </Suspense>
    </div>
  );
}
