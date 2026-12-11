// Vectors from AgriClimate Explorer frontend/tests/unit/csv.test.ts, Zero Hunger Explorer
// tests/unit/statistical_rules.test.ts ("prevents CSV spreadsheet formula injection"), and Food Trade
// Navigator tests/metrics.test.ts ("CSV escapes external text"), at the SHAs in docs/UPSTREAM_AUDIT.md.
import { describe, expect, it } from 'vitest';
import type { Geography, Observation, Period, Series } from '@/core/contracts';
import {
  numberCell,
  OBSERVATION_CSV_COLUMNS,
  observationsCsv,
  safeFileName,
  textCell,
  toCsv,
} from '@/core/export/csv';
import geoFixture from '../../../fixtures/contracts/valid/geography--country.json';
import censoredFixture from '../../../fixtures/contracts/valid/observation--censored.json';
import censoredBoundFixture from '../../../fixtures/contracts/valid/observation--censored-lower-bound.json';
import ciFixture from '../../../fixtures/contracts/valid/observation--confidence-interval.json';
import missingFixture from '../../../fixtures/contracts/valid/observation--missing.json';
import zeroFixture from '../../../fixtures/contracts/valid/observation--true-zero.json';
import notedFixture from '../../../fixtures/contracts/valid/observation--source-note.json';
import periodFixture from '../../../fixtures/contracts/valid/period--annual.json';
import seriesFixture from '../../../fixtures/contracts/valid/series--faostat.json';

// Fixtures are schema-validated in tests/unit/contracts.test.ts; JSON imports widen literal types.
const as = <T>(f: { instance: unknown }) => f.instance as T;

/** Minimal RFC 4180 parser for assertions. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i] as string;
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\r' && s[i + 1] === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else field += c;
  }
  return rows;
}

describe('text cells (R-EXP-03)', () => {
  it('AgriClimate vectors', () => {
    expect(textCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(textCell('+1')).toBe("'+1");
    expect(textCell('-cmd')).toBe("'-cmd");
    expect(textCell('@SUM(A1)')).toBe("'@SUM(A1)");
  });

  it('Zero Hunger vectors', () => {
    expect(textCell('=CMD()')).toBe("'=CMD()");
    expect(textCell('+1+1')).toBe("'+1+1");
    expect(textCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(textCell('Burkina Faso')).toBe('Burkina Faso');
  });

  it('Food Trade Navigator vectors: triggers after whitespace or BOM, and quote escaping', () => {
    expect(textCell(' =2+2')).toBe("' =2+2");
    expect(textCell('\uFEFF=1')).toBe("'\uFEFF=1");
    expect(textCell('\tfoo')).toBe("'\tfoo");
    expect(textCell('a"b')).toBe('"a""b"');
  });

  it('fix: raw values that are plain numbers are not altered (Zero Hunger prefixed "-2.5")', () => {
    expect(textCell('-2.5')).toBe('-2.5');
    expect(textCell('-1e-3')).toBe('-1e-3');
    expect(textCell('<2.5')).toBe('<2.5');
  });

  it('fix: text starting with "-<digit>" that is not a plain number is neutralised (AgriWorld exempted it)', () => {
    expect(textCell('-1+cmd')).toBe("'-1+cmd");
    expect(textCell('-2+3')).toBe("'-2+3");
  });

  it('quotes separators and surrounding whitespace; empty for null', () => {
    expect(textCell('a,b')).toBe('"a,b"');
    expect(textCell('a;b')).toBe('"a;b"');
    expect(textCell('line\nbreak')).toBe('"line\nbreak"');
    expect(textCell(' padded ')).toBe('" padded "');
    expect(textCell(null)).toBe('');
  });
});

describe('number cells and documents', () => {
  it('AgriClimate vectors: negative numbers stay numeric', () => {
    expect(numberCell(-12.5)).toBe('-12.5');
    expect(numberCell(null)).toBe('');
    expect(numberCell(Number.NaN)).toBe('');
  });

  it('numbers are locale-independent and zero is written as 0', () => {
    expect(numberCell(1234.5)).toBe('1234.5');
    expect(numberCell(0)).toBe('0');
  });

  it('AgriClimate vector: BOM, quoting, accents; CRLF line endings', () => {
    const csv = toCsv(['name', 'value'], [[{ text: "Côte d'Ivoire, Rep." }, { num: 1 }]]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(`"Côte d'Ivoire, Rep.",1`);
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('Zero Hunger vector: formula inside a document', () => {
    const doc = toCsv(['country', 'note'], [[{ text: 'Italy' }, { text: '=HYPERLINK("http://evil")' }]]);
    expect(doc).toContain(`"'=HYPERLINK(""http://evil"")"`);
  });
});

describe('safe file names (R-EXP-03)', () => {
  it('strips accents, separators, and path traversal', () => {
    expect(safeFileName("Côte d'Ivoire / 2024.csv")).toBe('Cote_d_Ivoire_2024.csv');
    expect(safeFileName('../etc/passwd')).toBe('etc_passwd');
    expect(safeFileName('')).toBe('agrinexus-export');
    expect(safeFileName('x'.repeat(300))).toHaveLength(120);
  });
});

describe('observation CSV (R-EXP-02)', () => {
  const series = as<Series>(seriesFixture);
  const geography = as<Geography>(geoFixture);
  const period = as<Period>(periodFixture);
  const rows = [zeroFixture, censoredFixture, missingFixture, ciFixture, censoredBoundFixture, notedFixture].map((f) => ({
    observation: as<Observation>(f),
    series,
    geography,
    period,
  }));

  const parsed = parseCsv(observationsCsv(rows, 'en'));
  const header = parsed[0] as string[];
  const col = (r: string[], name: (typeof OBSERVATION_CSV_COLUMNS)[number]) => r[header.indexOf(name)];

  it('has the documented header and one line per observation', () => {
    expect(header).toEqual([...OBSERVATION_CSV_COLUMNS]);
    expect(parsed).toHaveLength(1 + rows.length);
    expect(parsed.every((r) => r.length === OBSERVATION_CSV_COLUMNS.length)).toBe(true);
  });

  it('writes a true zero as 0 and a missing value as empty, with their statuses', () => {
    const zero = parsed[1] as string[];
    const missing = parsed[3] as string[];
    expect([col(zero, 'raw_value'), col(zero, 'numeric_value'), col(zero, 'status')]).toEqual(['0', '0', 'observed']);
    expect([col(missing, 'raw_value'), col(missing, 'numeric_value'), col(missing, 'status')]).toEqual([
      '',
      '',
      'missing',
    ]);
  });

  it('keeps the censored string, qualifier, and flags', () => {
    const censored = parsed[2] as string[];
    expect(col(censored, 'raw_value')).toBe('<2.5');
    expect(col(censored, 'numeric_value')).toBe('');
    expect(col(censored, 'qualifier_comparator')).toBe('<');
    expect(col(censored, 'qualifier_bound')).toBe('2.5');
    expect(col(censored, 'flags')).toBe('E');
  });

  it('carries uncertainty, period dates, codes, and source release', () => {
    const ci = parsed[4] as string[];
    expect([col(ci, 'lower_bound'), col(ci, 'upper_bound'), col(ci, 'uncertainty_type'), col(ci, 'uncertainty_level')]).toEqual([
      '11.1',
      '13.5',
      'confidence_interval',
      '0.95',
    ]);
    expect([col(ci, 'period_start'), col(ci, 'period_end')]).toEqual(['2024-01-01', '2024-12-31']);
    expect([col(ci, 'iso3'), col(ci, 'm49'), col(ci, 'faostat_area_code')]).toEqual(['BFA', '854', '233']);
    expect(col(ci, 'source_release_id')).toBe('faostat:FS:2026-11-23');
    expect(col(ci, 'provenance_class')).toBe('faostat');
  });

  it('writes a censored bound as published, never as a number (M2-04)', () => {
    const cb = parsed[5] as string[];
    expect([col(cb, 'numeric_value'), col(cb, 'lower_bound'), col(cb, 'upper_bound')]).toEqual(['0.9', '<0.5', '1.4']);
    expect([col(cb, 'uncertainty_type'), col(cb, 'uncertainty_level')]).toEqual(['confidence_interval', '']);
  });

  it("keeps the source row's note, and leaves it empty where there is none (1.10.0)", () => {
    expect(col(parsed[6] as string[], 'source_note')).toBe('Estimated data using trading partners database');
    expect(col(parsed[1] as string[], 'source_note')).toBe('');
  });

  it('uses French labels when asked', () => {
    const fr = parseCsv(observationsCsv(rows, 'fr'));
    expect(fr[1]?.[OBSERVATION_CSV_COLUMNS.indexOf('series_label')]).toBe('Production de céréales');
    expect(fr[0]).toEqual([...OBSERVATION_CSV_COLUMNS]);
  });
});
