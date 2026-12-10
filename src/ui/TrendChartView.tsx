// Line chart of one series over time (R-UX-05), drawn with tree-shaken ECharts 6 and its SVG
// renderer. Loaded lazily. Years without a number are gaps, never zero (R-DATA-10). The chart is
// hidden from assistive technology because the table next to it carries every value.
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';
import type { TrendChartProps } from './TrendChart';

/** ECharts writes tooltips as HTML; release text is escaped before it gets there. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

echarts.use([LineChart, GridComponent, TooltipComponent, SVGRenderer]);

const INK = { light: { line: '#2370cd', text: '#4a524d', grid: '#e4e6e3' }, dark: { line: '#84b9f3', text: '#b8c0ba', grid: '#2c322f' } };

export default function TrendChartView({ points, formatValue, formatAxis, scheme }: TrendChartProps) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const ink = INK[scheme];
    const chart = echarts.init(el.current, null, { renderer: 'svg' });
    chart.setOption({
      animation: false,
      grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'axis',
        formatter: (params: unknown) => {
          const p = (Array.isArray(params) ? params[0] : params) as { dataIndex: number } | undefined;
          const point = p ? points[p.dataIndex] : undefined;
          return point ? escapeHtml(`${point.label}: ${formatValue(point)}`) : '';
        },
      },
      xAxis: {
        type: 'category',
        data: points.map((p) => p.label),
        axisLine: { lineStyle: { color: ink.grid } },
        axisTick: { show: false },
        axisLabel: { color: ink.text, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: ink.grid } },
        axisLabel: { color: ink.text, formatter: (v: number) => formatAxis(v) },
      },
      series: [
        {
          type: 'line',
          data: points.map((p) => p.value),
          connectNulls: false,
          showSymbol: points.length <= 30,
          symbolSize: 8,
          lineStyle: { width: 2, color: ink.line },
          itemStyle: { color: ink.line },
        },
      ],
    });
    const resize = () => chart.resize();
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      chart.dispose();
    };
  }, [points, formatValue, formatAxis, scheme]);
  return <div ref={el} className="trend-chart__canvas" aria-hidden="true" data-testid="trend-chart" />;
}
