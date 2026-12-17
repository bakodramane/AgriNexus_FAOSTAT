// Pure SVG/PNG image captioning, file naming, and standalone SVG composition (M5-09; R-EXP-04,
// R-STAT-05, R-BRAND-01 to R-BRAND-06, P-SH-13, D-131). Zero React or browser DOM imports.
import { safeFileName } from './csv';

export type ExportScheme = 'light' | 'dark';

export interface ImageSourceMeta {
  label: string;
  edition?: string | null;
  sourceReleaseId?: string | null;
}

export interface ImageCaptionSpec {
  kind: 'chart' | 'map';
  title: string;
  unit: string;
  periods: string;
  sources: readonly ImageSourceMeta[];
  releaseId: string;
  synthetic: boolean;
  licences: readonly string[];
  /** ISO date (YYYY-MM-DD) of the export. */
  accessDate: string;
  disclaimer: string;
  /** Maps only (R-STAT-05). */
  boundaryAttribution?: string | null;
  /** Maps only (R-STAT-05). */
  boundaryDisclaimer?: string | null;
  /** Register status "experimental" (F-2). Says nothing about ranking. */
  experimental?: boolean;
  /** True only when a series in the image has rank_eligible: false; never inferred from status. */
  notRankEligible?: boolean;
  /** Derived series method description (R-BRAND-06). */
  derivedMethod?: string | null;
  /** FAOSTAT TM bilateral third-party note (L-02). */
  bilateralThirdPartyNote?: string | null;
  /** Additional methodological notes (e.g. non-causal caveat on scatter). */
  extraNotes?: readonly string[] | undefined;
}

export interface ImageCaptionLabels {
  period: string;
  source: string;
  release: string;
  licence: string;
  accessed: string;
  boundaries: string;
  experimental: string;
  notRankEligible: string;
  derived: (method: string) => string;
  synthetic: string;
}

export interface ExportLegendSwatch {
  label: string;
  colour?: string;
  hatch?: 'reported' | 'disputed';
}

export interface ExportLegendCircle {
  label: string;
  radius: number;
}

export interface ExportLegendSpec {
  title?: string;
  swatches?: readonly ExportLegendSwatch[];
  circles?: readonly ExportLegendCircle[];
  notes?: readonly string[];
}

export interface ComposeSvgOptions {
  /** Inner SVG markup (either full `<svg ...>...</svg>` or `<g>...</g>`). */
  innerSvg: string;
  innerWidth: number;
  innerHeight: number;
  title: string;
  subtitle?: string | undefined;
  scheme: ExportScheme;
  legend?: ExportLegendSpec | undefined;
  captionLines: readonly string[];
}

export interface ComposedSvg {
  svg: string;
  width: number;
  height: number;
}

const THEME_INK: Record<
  ExportScheme,
  { bg: string; fg: string; muted: string; border: string; noData: string; hatch: string; symbol: string }
> = {
  light: {
    bg: '#fbfbf8',
    fg: '#1a2420',
    muted: '#4a524d',
    border: '#d6dbd7',
    noData: '#ebeae4',
    hatch: '#6c736e',
    symbol: '#1e6b58',
  },
  dark: {
    bg: '#141816',
    fg: '#eef2ef',
    muted: '#b8c0ba',
    border: '#2c322f',
    noData: '#262c29',
    hatch: '#8f9893',
    symbol: '#57b59e',
  },
};

/** Safe file name carrying the release ID and `_SYNTHETIC` suffix on fixture releases. */
export function imageFileName(
  releaseId: string,
  synthetic: boolean,
  subject: string,
  extension: 'svg' | 'png',
): string {
  const synth = synthetic ? '_SYNTHETIC' : '';
  return `${safeFileName(`agrinexus_${releaseId}_${subject}${synth}`)}.${extension}`;
}

/** Escape text for safe embedding inside SVG XML elements and attributes. */
export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Format an ISO UTC date (`YYYY-MM-DD`) from a Date or ISO timestamp. */
export function isoAccessDate(now: Date | string = new Date()): string {
  const iso = typeof now === 'string' ? now : now.toISOString();
  return iso.slice(0, 10);
}

/**
 * Build the structured caption lines drawn into every exported SVG and PNG (R-EXP-04, R-STAT-05,
 * R-BRAND-01 to R-BRAND-06). Every applicable field is preserved verbatim in the active language.
 */
export function buildImageCaptionLines(spec: ImageCaptionSpec, labels: ImageCaptionLabels): string[] {
  const lines: string[] = [];
  const titleWithUnit = spec.unit ? `${spec.title} (${spec.unit})` : spec.title;
  lines.push(`${titleWithUnit} — ${labels.period}: ${spec.periods}`);

  const sourceParts = spec.sources.map((s) => {
    const bits = [s.label];
    if (s.edition) bits.push(s.edition);
    if (s.sourceReleaseId) bits.push(`[${s.sourceReleaseId}]`);
    return bits.join(' ');
  });
  const sourceText = sourceParts.length > 0 ? sourceParts.join('; ') : '—';
  const licenceText = spec.licences.length > 0 ? [...new Set(spec.licences)].join('; ') : '—';

  lines.push(`${labels.source}: ${sourceText}`);
  lines.push(
    `${labels.release}: ${spec.releaseId} | ${labels.licence}: ${licenceText} | ${labels.accessed}: ${spec.accessDate}`,
  );

  if (spec.derivedMethod) {
    lines.push(labels.derived(spec.derivedMethod));
  }
  if (spec.experimental) {
    lines.push(labels.experimental);
  }
  if (spec.notRankEligible) {
    lines.push(labels.notRankEligible);
  }
  if (spec.bilateralThirdPartyNote) {
    lines.push(spec.bilateralThirdPartyNote);
  }
  if (spec.kind === 'map') {
    if (spec.boundaryAttribution) {
      lines.push(`${labels.boundaries}: ${spec.boundaryAttribution}`);
    }
    if (spec.boundaryDisclaimer) {
      lines.push(spec.boundaryDisclaimer);
    }
  }
  if (spec.synthetic) {
    lines.push(labels.synthetic);
  }
  if (spec.extraNotes) {
    for (const note of spec.extraNotes) {
      if (note.trim()) lines.push(note.trim());
    }
  }
  lines.push(spec.disclaimer);
  return lines;
}

/** Word-wrap a line into visual rows of roughly `maxChars` characters for crisp SVG text layout. */
export function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || (words.length === 1 && words[0] === '')) return [];
  const out: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      out.push(current);
      current = word;
    }
  }
  if (current) out.push(current);
  return out;
}

/** Extract the inner body and optional viewBox from an `<svg ...>...</svg>` string. */
function unwrapInnerSvg(raw: string, fallbackW: number, fallbackH: number): { viewBox: string; body: string } {
  const trimmed = raw.trim();
  const openMatch = /^<svg\b([^>]*)>/i.exec(trimmed);
  if (!openMatch) {
    return { viewBox: `0 0 ${fallbackW} ${fallbackH}`, body: trimmed };
  }
  const attrs = openMatch[1] ?? '';
  const vbMatch = /viewBox\s*=\s*["']([^"']+)["']/i.exec(attrs);
  const wMatch = /\bwidth\s*=\s*["']([0-9.]+)(?:px)?["']/i.exec(attrs);
  const hMatch = /\bheight\s*=\s*["']([0-9.]+)(?:px)?["']/i.exec(attrs);
  const vb = vbMatch?.[1] ?? `0 0 ${wMatch?.[1] ?? fallbackW} ${hMatch?.[1] ?? fallbackH}`;
  const closeIdx = trimmed.lastIndexOf('</svg>');
  const body = closeIdx > openMatch[0].length ? trimmed.slice(openMatch[0].length, closeIdx) : '';
  return { viewBox: vb, body };
}

/**
 * Compose a complete, self-contained, accessible SVG document containing:
 * - solid theme background;
 * - header title and subtitle;
 * - embedded chart or Equal Earth map graphic;
 * - complete legend (classes, proportional circles, no-data, hatched reported/censored, disputed);
 * - wrapped multi-line caption footer with every provenance and disclaimer line.
 */
export function composeCaptionedSvg(options: ComposeSvgOptions): ComposedSvg {
  const ink = THEME_INK[options.scheme];
  const padX = 24;
  const padTop = 22;
  const padBottom = 18;
  const contentWidth = Math.max(760, Math.round(options.innerWidth));
  const width = contentWidth + padX * 2;
  const innerW = contentWidth;
  const innerH = Math.max(220, Math.round((options.innerHeight / Math.max(1, options.innerWidth)) * innerW));

  const titleLines = wrapText(options.title, Math.floor(contentWidth / 9.2));
  const subtitleLines = options.subtitle ? wrapText(options.subtitle, Math.floor(contentWidth / 7.5)) : [];
  let y = padTop;

  const headerParts: string[] = [];
  for (const line of titleLines) {
    y += 20;
    headerParts.push(
      `<text x="${padX}" y="${y}" fill="${ink.fg}" font-size="16" font-weight="700">${escapeXml(line)}</text>`,
    );
  }
  for (const line of subtitleLines) {
    y += 16;
    headerParts.push(`<text x="${padX}" y="${y}" fill="${ink.muted}" font-size="12.5">${escapeXml(line)}</text>`);
  }

  y += 12;
  const graphicY = y;
  const { viewBox, body } = unwrapInnerSvg(options.innerSvg, options.innerWidth, options.innerHeight);
  y += innerH + 14;

  // Legend block (preserves every class, no-data swatch, reported/censored hatch, disputed hatch, circles, and notes).
  const legendParts: string[] = [];
  const legend = options.legend;
  const hasLegend =
    legend &&
    ((legend.swatches && legend.swatches.length > 0) ||
      (legend.circles && legend.circles.length > 0) ||
      (legend.notes && legend.notes.length > 0));

  if (hasLegend && legend) {
    legendParts.push(
      `<line x1="${padX}" y1="${y}" x2="${width - padX}" y2="${y}" stroke="${ink.border}" stroke-width="1"/>`,
    );
    y += 16;
    if (legend.title) {
      legendParts.push(
        `<text x="${padX}" y="${y}" fill="${ink.fg}" font-size="12" font-weight="600">${escapeXml(legend.title)}</text>`,
      );
      y += 14;
    }

    if (legend.circles && legend.circles.length > 0) {
      let cx = padX + 4;
      const maxR = Math.max(...legend.circles.map((c) => c.radius), 6);
      const rowCenterY = y + maxR + 2;
      for (const c of legend.circles) {
        const r = Math.max(2, Math.min(26, c.radius));
        cx += r;
        legendParts.push(
          `<circle cx="${cx}" cy="${rowCenterY}" r="${r}" fill="${ink.symbol}" fill-opacity="0.72" stroke="${ink.hatch}" stroke-width="0.75"/>`,
        );
        cx += r + 6;
        legendParts.push(
          `<text x="${cx}" y="${rowCenterY + 4}" fill="${ink.fg}" font-size="11.5">${escapeXml(c.label)}</text>`,
        );
        cx += Math.max(48, c.label.length * 6.8) + 14;
      }
      y = rowCenterY + maxR + 12;
    }

    if (legend.swatches && legend.swatches.length > 0) {
      let sx = padX;
      let sy = y;
      const rowHeight = 20;
      for (const sw of legend.swatches) {
        const itemWidth = 24 + Math.max(48, Math.ceil(sw.label.length * 6.6)) + 16;
        if (sx + itemWidth > width - padX && sx > padX) {
          sx = padX;
          sy += rowHeight;
        }
        const fill =
          sw.hatch === 'reported'
            ? 'url(#agrinexus-export-hatch-reported)'
            : sw.hatch === 'disputed'
              ? 'url(#agrinexus-export-hatch-disputed)'
              : (sw.colour ?? ink.noData);
        legendParts.push(
          `<rect x="${sx}" y="${sy - 10}" width="18" height="12" rx="2" fill="${fill}" stroke="${ink.hatch}" stroke-width="0.6"/>`,
        );
        legendParts.push(
          `<text x="${sx + 23}" y="${sy}" fill="${ink.fg}" font-size="11.5">${escapeXml(sw.label)}</text>`,
        );
        sx += itemWidth;
      }
      y = sy + 14;
    }

    if (legend.notes && legend.notes.length > 0) {
      const noteChars = Math.floor(contentWidth / 6.3);
      for (const note of legend.notes) {
        for (const wrapped of wrapText(note, noteChars)) {
          y += 14;
          legendParts.push(
            `<text x="${padX}" y="${y}" fill="${ink.muted}" font-size="11">${escapeXml(wrapped)}</text>`,
          );
        }
      }
      y += 6;
    }
  }

  // Caption footer (drawn directly inside the SVG and carried into PNG rasterisation).
  const captionParts: string[] = [];
  captionParts.push(
    `<line x1="${padX}" y1="${y}" x2="${width - padX}" y2="${y}" stroke="${ink.border}" stroke-width="1"/>`,
  );
  y += 6;
  const capChars = Math.floor(contentWidth / 6.2);
  for (const rawLine of options.captionLines) {
    for (const line of wrapText(rawLine, capChars)) {
      y += 14.5;
      captionParts.push(
        `<text x="${padX}" y="${y}" fill="${ink.muted}" font-size="11">${escapeXml(line)}</text>`,
      );
    }
  }

  const height = Math.ceil(y + padBottom);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif">`,
    `<title>${escapeXml(options.title)}</title>`,
    `<defs>`,
    `  <pattern id="agrinexus-export-hatch-reported" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`,
    `    <rect width="6" height="6" fill="${ink.noData}"/>`,
    `    <line x1="0" y1="0" x2="0" y2="6" stroke="${ink.hatch}" stroke-width="1.5"/>`,
    `  </pattern>`,
    `  <pattern id="agrinexus-export-hatch-disputed" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(135)">`,
    `    <rect width="6" height="6" fill="${ink.noData}"/>`,
    `    <line x1="0" y1="0" x2="0" y2="6" stroke="${ink.hatch}" stroke-width="1.5"/>`,
    `  </pattern>`,
    `</defs>`,
    `<rect x="0" y="0" width="${width}" height="${height}" fill="${ink.bg}"/>`,
    `<g data-export-section="header">`,
    ...headerParts,
    `</g>`,
    `<svg x="${padX}" y="${graphicY}" width="${innerW}" height="${innerH}" viewBox="${escapeXml(viewBox)}" preserveAspectRatio="xMidYMid meet">`,
    body,
    `</svg>`,
    legendParts.length > 0 ? `<g data-export-section="legend">\n${legendParts.join('\n')}\n</g>` : '',
    `<g data-export-section="caption">`,
    ...captionParts,
    `</g>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');

  return { svg, width, height };
}
