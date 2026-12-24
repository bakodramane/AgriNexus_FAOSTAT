// Lazy SVG and PNG image export engine (M5-09; R-EXP-04, R-STAT-05, P-SH-13, D-131).
// Loaded strictly via dynamic import() on export click so zero export code enters the initial shell.
// Charts are captured directly from ECharts' SVG DOM node; maps are rendered cleanly via d3-geo Equal
// Earth (src/geo/exportMap.ts) without enabling WebGL preserveDrawingBuffer. PNGs rasterise the exact
// captioned and legended SVG at 2x scale onto an offscreen canvas.
import {
  composeCaptionedSvg,
  type ComposedSvg,
  type ExportLegendSpec,
  type ExportScheme,
} from '@/core';
import { renderExportMapSvg, type RenderMapExportInput } from '@/geo/exportMap';
import { COMPARE_COLOURS } from './compare';
import { downloadBlob, downloadText } from './download';

export type ImageExportFormat = 'svg' | 'png';

/**
 * Normalise a cloned dark-theme ECharts SVG to the print-friendly light theme (M5-10, D-132).
 * Maps only the known ECharts dark tokens used by TrendChartView, CompareChartView, and ScatterChartView.
 */
export function normaliseChartSvgForLightExport(svgXml: string): string {
  const pairs: readonly [string, string][] = [
    ['#b8c0ba', '#4a524d'],
    ['#ecefea', '#1b1f1d'],
    ['#2c322f', '#e4e6e3'],
    ['#141816', '#fbfbf8'],
    ['#84b9f3', '#2370cd'],
    ['#5cc4ad', '#1b5e50'],
    ['rgba(132, 185, 243, 0.22)', 'rgba(35, 112, 205, 0.18)'],
    ['rgba(132,185,243,0.22)', 'rgba(35,112,205,0.18)'],
    ...COMPARE_COLOURS.dark.map((darkHex, i): [string, string] => [darkHex, COMPARE_COLOURS.light[i] ?? darkHex]),
  ];
  let out = svgXml;
  for (const [dark, light] of pairs) {
    out = out.replaceAll(dark, light);
    out = out.replaceAll(dark.toUpperCase(), light);
  }
  return out;
}

/** Rasterise a standalone SVG string into a 2x crisp PNG Blob via an offscreen canvas. */
export async function svgToPngBlob(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode SVG for PNG rasterisation'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas PNG export returned null'));
      }, 'image/png');
    });
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function emitComposed(composed: ComposedSvg, fileName: string, format: ImageExportFormat): Promise<void> {
  if (format === 'svg') {
    downloadText(fileName, composed.svg, 'image/svg+xml;charset=utf-8');
    return;
  }
  const png = await svgToPngBlob(composed.svg, composed.width, composed.height, 2);
  downloadBlob(fileName, png);
}

export interface ExportChartImageInput {
  container: HTMLElement | null;
  format: ImageExportFormat;
  fileName: string;
  title: string;
  subtitle?: string;
  /** Screen scheme at capture time; exports always render on the print-friendly light theme (D-132). */
  scheme: ExportScheme;
  legend?: ExportLegendSpec;
  captionLines: readonly string[];
}

/** Export any ECharts SVG chart container with title, legend, and full provenance caption. */
export async function exportChartImage(input: ExportChartImageInput): Promise<void> {
  let svgEl = input.container?.querySelector('svg') ?? null;
  // Wait briefly if the lazy ECharts chunk is still mounting its SVG element.
  for (let i = 0; !svgEl && i < 30; i += 1) {
    await new Promise((r) => setTimeout(r, 50));
    svgEl = input.container?.querySelector('svg') ?? null;
  }
  if (!svgEl) throw new Error('Chart SVG element not ready for export');
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  for (const script of clone.querySelectorAll('script')) script.remove();
  const rect = svgEl.getBoundingClientRect();
  const wAttr = Number.parseFloat(svgEl.getAttribute('width') ?? '');
  const hAttr = Number.parseFloat(svgEl.getAttribute('height') ?? '');
  const innerWidth = Math.max(320, Math.round(rect.width || (Number.isFinite(wAttr) ? wAttr : 760)));
  const innerHeight = Math.max(180, Math.round(rect.height || (Number.isFinite(hAttr) ? hAttr : 320)));
  if (!clone.getAttribute('viewBox')) {
    clone.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
  }
  const rawXml = new XMLSerializer().serializeToString(clone);
  const xml = input.scheme === 'dark' ? normaliseChartSvgForLightExport(rawXml) : rawXml;
  const composed = composeCaptionedSvg({
    innerSvg: xml,
    innerWidth,
    innerHeight,
    title: input.title,
    subtitle: input.subtitle,
    scheme: 'light',
    legend: input.legend,
    captionLines: input.captionLines,
  });
  await emitComposed(composed, input.fileName, input.format);
}

export interface ExportMapImageInput extends RenderMapExportInput {
  format: ImageExportFormat;
  fileName: string;
}

/** Export any map (choropleth, symbol, or bilateral flow) as captioned SVG or 2x PNG on the light theme (D-132). */
export async function exportMapImage(input: ExportMapImageInput): Promise<void> {
  const composed = renderExportMapSvg({ ...input, scheme: 'light' });
  await emitComposed(composed, input.fileName, input.format);
}
