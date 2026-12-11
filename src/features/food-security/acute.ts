// Acute food insecurity (IPC/CH) as status and official links only (P-FS-12, R-STAT-01). Ported from
// Zero Hunger Explorer 57f67c3 `src/features/acute/AcuteIpcView.tsx` (phase scale and its wording) and
// the rule of its `test_ipc_adapter_never_fabricates_without_token`: an IPC or Cadre Harmonisé phase is
// published by its analysts and is never inferred here. The status reads only which sources the release
// carries; it never sees an observation, so no PoU, FIES, or other value can turn into a phase.
import type { Series } from '@/core';

/** Source ids that would carry IPC or Cadre Harmonisé analyses, once cleared (L-08) and registered. */
export const ACUTE_SOURCES: ReadonlySet<string> = new Set(['ipc', 'ipc_ch', 'cadre_harmonise']);

export type AcuteStatus = { status: 'not_in_release' } | { status: 'in_release'; series: string[] };

export function acuteStatus(series: readonly Pick<Series, 'series_id' | 'source_id'>[]): AcuteStatus {
  const ids = series.filter((s) => s.source_id !== null && ACUTE_SOURCES.has(s.source_id)).map((s) => s.series_id);
  return ids.length > 0 ? { status: 'in_release', series: ids } : { status: 'not_in_release' };
}

/** The five IPC/CH phases, in order; their names and descriptions are in the i18n messages. */
export const ACUTE_PHASES = [1, 2, 3, 4, 5] as const;

/** Official pages, from the upstream view. */
export const ACUTE_LINKS = [
  { id: 'portal', href: 'https://www.ipcinfo.org/' },
  { id: 'manual', href: 'https://www.ipcinfo.org/ipc-manual-interactive/' },
] as const;
