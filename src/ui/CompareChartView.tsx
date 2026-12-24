// Aligned trends of up to five areas (M2-10, P-AG-08): one value axis, 2 px lines, gaps where an area
// has no number. Hidden from assistive technology: the legend names each line and the table beside it
// carries every value with its status.
import { LineChart } from 'echarts/charts';
import { GraphicComponent, GridComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';
import type { CompareChartProps } from './CompareChart';
import { lastObserved, MAX_LABELLED_SERIES, placeLabels, tooltipRows } from './chartLabels';
import { escapeHtml } from './TrendChartView';

echarts.use([LineChart, GraphicComponent, GridComponent, TooltipComponent, SVGRenderer]);

const INK = {
  light: { text: '#4a524d', grid: '#e4e6e3', surface: '#fbfbf8', tipBg: '#ffffff', tipBorder: '#6b736e', tipText: '#1b1f1d' },
  dark: { text: '#b8c0ba', grid: '#2c322f', surface: '#141816', tipBg: '#1b211e', tipBorder: '#7d8781', tipText: '#ecefea' },
};

const FONT = '12px system-ui, sans-serif';
const LABEL_H = 16;
const SWATCH = 8;
const LEAD = 6;
/** End labels take at most this share of the chart's width; wider names leave the legend to name the lines. */
const MAX_SHARE = 0.35;

let canvas: CanvasRenderingContext2D | null | undefined;
/** Width of a label's text in the label font; an estimate where there is no canvas (tests). */
function textWidth(text: string): number {
  if (canvas === undefined) {
    try {
      canvas = document.createElement('canvas').getContext('2d');
    } catch {
      canvas = null;
    }
    if (canvas) canvas.font = FONT;
  }
  return canvas ? canvas.measureText(text).width : text.length * 7;
}

export default function CompareChartView({ labels, lines, formatValue, formatAxis, noData, scheme }: CompareChartProps) {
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
          // Every series at the hovered period, in legend order, as the table writes it (UX-10).
          const rows = tooltipRows(lines, first.dataIndex, formatValue, noData).map(
            (r) => `<svg width="8" height="8" aria-hidden="true"><rect width="8" height="8" fill="${escapeHtml(r.colour)}"></rect></svg> ${escapeHtml(r.name)}: ${escapeHtml(r.text)}`,
          );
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
    // End-of-line labels (UX-10): one to four series, each at its last observed point, nudged apart with
    // leader lines; if they cannot all be placed, or the names are too wide, none are drawn.
    const labelled = lines.length >= 1 && lines.length <= MAX_LABELLED_SERIES ? lines.map((l) => ({ line: l, last: lastObserved(l.values) })) : [];
    const drawLabels = () => {
      const clear = () => chart.setOption({ graphic: { elements: [] } }, { replaceMerge: ['graphic'] });
      const width = chart.getWidth();
      const wanted = labelled.filter((l) => l.last !== null);
      const gutter = Math.max(0, ...wanted.map((l) => SWATCH + 4 + textWidth(l.line.name))) + LEAD + 4;
      if (wanted.length === 0 || gutter > width * MAX_SHARE) {
        chart.setOption({ grid: { right: 16 } });
        return clear();
      }
      chart.setOption({ grid: { right: gutter } });
      const requests = wanted.map((l) => {
        const i = lines.indexOf(l.line);
        const last = l.last as { index: number; value: number };
        const [px, py] = chart.convertToPixel({ seriesIndex: i }, [labels[last.index] ?? '', last.value]) as [number, number];
        return { id: String(i), x: px + LEAD, y: py, width: SWATCH + 4 + textWidth(l.line.name), height: LABEL_H, ax: px, ay: py };
      });
      // Labels stay clear of the chart's top edge and of the axis labels along the bottom.
      const placed = placeLabels(requests, { top: 8, bottom: chart.getHeight() - 28 });
      if (!placed) {
        chart.setOption({ grid: { right: 16 } });
        return clear();
      }
      const elements = placed.flatMap((p, n) => {
        const line = lines[Number(p.id)] as (typeof lines)[number];
        const anchor = requests[n] as (typeof requests)[number];
        const out: object[] = [];
        if (p.nudged)
          out.push({
            type: 'polyline',
            silent: true,
            shape: {
              points: [
                [anchor.ax + 2, anchor.ay],
                [p.x - 2, p.y],
              ],
            },
            style: { stroke: ink.text, lineWidth: 1, fill: 'none' },
          });
        out.push({ type: 'rect', silent: true, shape: { x: p.x, y: p.y - SWATCH / 2, width: SWATCH, height: SWATCH }, style: { fill: line.colour } });
        out.push({ type: 'text', silent: true, x: p.x + SWATCH + 4, y: p.y, style: { text: line.name, fill: ink.tipText, font: FONT, verticalAlign: 'middle' } });
        return out;
      });
      chart.setOption({ graphic: { elements } }, { replaceMerge: ['graphic'] });
    };
    drawLabels();
    const resize = () => {
      chart.resize();
      drawLabels();
    };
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
  }, [labels, lines, formatValue, formatAxis, noData, scheme]);
  return <div ref={el} className="trend-chart__canvas" aria-hidden="true" data-testid="compare-chart" />;
}
