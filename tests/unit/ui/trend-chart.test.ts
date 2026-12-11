// The trend chart's bounds band (M2-07, R-STAT-01): two stacked series, gaps where a point lacks
// either bound as a number; no band at all for a series without bounds. Synthetic values only.
import { describe, expect, it } from 'vitest';
import { bandSeries, escapeHtml } from '@/ui/TrendChartView';

describe('bounds band', () => {
  it('stacks the lower bound and the width, with gaps where a point has no band', () => {
    const series = bandSeries(
      [
        { label: '2021-2023', value: 1, band: { lower: 0.6, upper: 1.4 } },
        { label: '2022-2024', value: 2, band: null },
        { label: '2023-2025', value: 3, band: { lower: 2, upper: 4.5 } },
      ],
      'rgba(0,0,0,0.2)',
    ) as { name: string; stack: string; data: (number | null)[] }[];
    expect(series.map((s) => [s.name, s.stack])).toEqual([
      ['lower', 'band'],
      ['band', 'band'],
    ]);
    expect(series[0]?.data).toEqual([0.6, null, 2]);
    expect(series[1]?.data.map((d) => (d === null ? null : +d.toFixed(10)))).toEqual([0.8, null, 2.5]);
  });

  it('draws nothing for points without bounds', () => {
    expect(bandSeries([{ label: '2024', value: 1 }], 'x')).toEqual([]);
  });

  it('escapes tooltip text', () => {
    expect(escapeHtml('<b>&')).toBe('&#60;b&#62;&#38;');
  });
});
