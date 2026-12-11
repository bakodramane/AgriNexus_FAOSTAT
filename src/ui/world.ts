// The World aggregate, shared by the SDG 2 tracker and the headline cards (M2-09, M2-10). Releases name it
// with FAOSTAT's area code or the M49 code; the first one a release carries is used.
export const WORLD_GEO_IDS: readonly string[] = ['fao:5000', 'm49:001'];

export function worldGeoId(has: (geoId: string) => boolean): string | null {
  return WORLD_GEO_IDS.find(has) ?? null;
}

export { latestObservation } from '@/core';
