// Cross-sectional country scatter plot (M5-03; R-CMP-03, P-CL-06). Tree-shaken ECharts SVG renderer:
// one value axis per variable labelled with its unit, points of 10 px (>= 8 px), rich HTML-escaped hover
// tooltip, and NO fitted or trend line. Reuses one ECharts instance across period updates so cached filter
// changes stay well within the 300 ms p95 budget (R-PERF). Hidden from assistive technology because the
// accessible table directly below it carries every point, value, unit, status, and flag.
import { ScatterChart as EChartsScatter } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';
import type { ScatterChartProps, ScatterPlotPoint } from './ScatterChart';
import { escapeHtml } from './TrendChartView';

echarts.use([EChartsScatter, GridComponent, TooltipComponent, SVGRenderer]);

const INK = {
  light: { text: '#4a524d', grid: '#e4e6e3', surface: '#fbfbf8', point: '#1b5e50', tipBg: '#ffffff', tipBorder: '#6b736e', tipText: '#1b1f1d' },
  dark: { text: '#b8c0ba', grid: '#2c322f', surface: '#141816', point: '#5cc4ad', tipBg: '#1b211e', tipBorder: '#7d8781', tipText: '#ecefea' },
};

export default function ScatterChartView({
  points,
  xLabel,
  yLabel,
  formatXAxis,
  formatYAxis,
  scheme,
}: ScatterChartProps) {
  const el = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const chart = echarts.init(el.current, null, { renderer: 'svg' });
    chartRef.current = chart;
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
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const ink = INK[scheme];
    chart.setOption(
      {
        animation: false,
        grid: { left: 64, right: 24, top: 24, bottom: 52, containLabel: true },
        tooltip: {
          trigger: 'item',
          backgroundColor: ink.tipBg,
          borderColor: ink.tipBorder,
          textStyle: { color: ink.tipText },
          formatter: (param: unknown) => {
            const item = param as { data?: { point?: ScatterPlotPoint } };
            const pt = item.data?.point;
            if (!pt) return '';
            const lines = [
              `<strong>${escapeHtml(pt.name)}</strong>`,
              `${escapeHtml(xLabel)}: ${escapeHtml(pt.xFormatted)}`,
              `${escapeHtml(yLabel)}: ${escapeHtml(pt.yFormatted)}`,
              escapeHtml(pt.periodText),
            ];
            if (pt.flagsText) lines.push(escapeHtml(pt.flagsText));
            return lines.join('<br>');
          },
        },
        xAxis: {
          type: 'value',
          scale: true,
          name: xLabel,
          nameLocation: 'middle',
          nameGap: 34,
          nameTextStyle: { color: ink.text, fontSize: 12 },
          axisLine: { lineStyle: { color: ink.grid } },
          splitLine: { lineStyle: { color: ink.grid } },
          axisLabel: { color: ink.text, hideOverlap: true, formatter: (v: number) => formatXAxis(v) },
        },
        yAxis: {
          type: 'value',
          scale: true,
          name: yLabel,
          nameLocation: 'middle',
          nameGap: 48,
          nameTextStyle: { color: ink.text, fontSize: 12 },
          axisLine: { lineStyle: { color: ink.grid } },
          splitLine: { lineStyle: { color: ink.grid } },
          axisLabel: { color: ink.text, formatter: (v: number) => formatYAxis(v) },
        },
        series: [
          {
            type: 'scatter',
            symbolSize: 10,
            data: points.map((point) => ({ value: [point.x, point.y], point })),
            itemStyle: {
              color: ink.point,
              borderColor: ink.surface,
              borderWidth: 1.5,
              opacity: 0.88,
            },
            emphasis: {
              scale: 1.3,
            },
          },
        ],
      },
    );
  }, [points, xLabel, yLabel, formatXAxis, formatYAxis, scheme]);

  return <div ref={el} className="scatter-chart__canvas" aria-hidden="true" data-testid="scatter-chart" />;
}
