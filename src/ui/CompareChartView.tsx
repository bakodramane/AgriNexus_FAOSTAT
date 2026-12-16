// Aligned trends of up to five areas (M2-10, P-AG-08): one value axis, 2 px lines, gaps where an area
// has no number. Hidden from assistive technology: the legend names each line and the table beside it
// carries every value with its status.
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';
import type { CompareChartProps } from './CompareChart';
import { escapeHtml } from './TrendChartView';

echarts.use([LineChart, GridComponent, TooltipComponent, SVGRenderer]);

const INK = {
  light: { text: '#4a524d', grid: '#e4e6e3', surface: '#fbfbf8', tipBg: '#ffffff', tipBorder: '#6b736e', tipText: '#1b1f1d' },
  dark: { text: '#b8c0ba', grid: '#2c322f', surface: '#141816', tipBg: '#1b211e', tipBorder: '#7d8781', tipText: '#ecefea' },
};

export default function CompareChartView({ labels, lines, formatValue, formatAxis, scheme }: CompareChartProps) {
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
          const list = (Array.isArray(params) ? params : [params]) as { dataIndex: number; seriesIndex: number }[];
          const first = list[0];
          if (!first) return '';
          const rows = lines.map((l) => `${escapeHtml(l.name)}: ${escapeHtml(formatValue(l.values[first.dataIndex] ?? null))}`);
          return [escapeHtml(labels[first.dataIndex] ?? ''), ...rows].join('<br>');
        },
      },
      xAxis: {
        type: 'category',
        data: [...labels],
        axisLine: { lineStyle: { color: ink.grid } },
        axisTick: { show: false },
        axisLabel: { color: ink.text, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: ink.grid } },
        axisLabel: { color: ink.text, formatter: (v: number) => formatAxis(v) },
      },
      series: lines.map((l) => ({
        type: 'line',
        name: l.name,
        data: [...l.values],
        connectNulls: false,
        showSymbol: labels.length <= 30,
        symbolSize: 8,
        lineStyle: { width: 2, color: l.colour },
        itemStyle: { color: l.colour, borderColor: ink.surface, borderWidth: 2 },
      })),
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
  }, [labels, lines, formatValue, formatAxis, scheme]);
  return <div ref={el} className="trend-chart__canvas" aria-hidden="true" data-testid="compare-chart" />;
}
