// Lazy wrapper for the cross-sectional scatter chart (M5-03; R-CMP-03, P-CL-06), so ECharts
// loads only when a scatter view is shown. Draws points only — never a fitted or trend line.
import { Suspense } from 'react';
import { lazyModule } from './lazyModule';
import './ui.css';

export interface ScatterPlotPoint {
  geoId: string;
  name: string;
  x: number;
  y: number;
  xFormatted: string;
  yFormatted: string;
  periodText: string;
  flagsText: string;
}

export interface ScatterChartProps {
  points: readonly ScatterPlotPoint[];
  xLabel: string;
  yLabel: string;
  formatXAxis: (value: number) => string;
  formatYAxis: (value: number) => string;
  scheme: 'light' | 'dark';
}

const View = lazyModule(() => import('./ScatterChartView'));

export function ScatterChart(props: ScatterChartProps & { loading: string }) {
  const { loading, ...rest } = props;
  return (
    <div className="scatter-chart">
      <Suspense fallback={<p className="trend-chart__loading">{loading}</p>}>
        <View {...rest} />
      </Suspense>
    </div>
  );
}
