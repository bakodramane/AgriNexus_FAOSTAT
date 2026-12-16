// Line chart of one series over time (R-UX-05), drawn with tree-shaken ECharts 6 and its SVG
// renderer. Loaded lazily. Years without a number are gaps, never zero (R-DATA-10). The chart is
// hidden from assistive technology because the table next to it carries every value. Bounds, where a
// point has both as numbers, are a light band behind the line (two stacked series: the lower bound,
// transparent, then the width up to the upper bound); a point without them leaves a gap in the band.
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

const INK = {
  light: {
    line: '#2370cd',
    band: 'rgba(35, 112, 205, 0.18)',
    text: '#4a524d',
    grid: '#e4e6e3',
    tipBg: '#ffffff',
    tipBorder: '#6b736e',
    tipText: '#1b1f1d',
  },
  dark: {
    line: '#84b9f3',
    band: 'rgba(132, 185, 243, 0.22)',
    text: '#b8c0ba',
    grid: '#2c322f',
    tipBg: '#1b211e',
    tipBorder: '#7d8781',
    tipText: '#ecefea',
  },
};

/** The band as two stacked, symbol-less series; none when no point has both bounds. */
export function bandSeries(points: readonly TrendChartProps['points'][number][], fill: string): object[] {
  if (!points.some((p) => p.band)) return [];
  const common = { type: 'line', stack: 'band', symbol: 'none', silent: true, connectNulls: false, lineStyle: { opacity: 0 }, tooltip: { show: false } };
  return [
    { ...common, name: 'lower', data: points.map((p) => (p.band ? p.band.lower : null)) },
    { ...common, name: 'band', data: points.map((p) => (p.band ? p.band.upper - p.band.lower : null)), areaStyle: { color: fill } },
  ];
}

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
        backgroundColor: ink.tipBg,
        borderColor: ink.tipBorder,
        textStyle: { color: ink.tipText },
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
        ...bandSeries(points, ink.band),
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
    // Escape puts the chart's tooltip away without moving the pointer (WCAG 1.4.13).
    const hideTip = (e: KeyboardEvent) => {
      if (e.key === 'Escape') chart.dispatchAction({ type: 'hideTip' });
    };
    window.addEventListener('keydown', hideTip);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', hideTip);
      chart.dispose();
    };
  }, [points, formatValue, formatAxis, scheme]);
  return <div ref={el} className="trend-chart__canvas" aria-hidden="true" data-testid="trend-chart" />;
}
