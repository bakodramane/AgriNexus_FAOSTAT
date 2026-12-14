// Accent-insensitive, case-insensitive normalisation for EN/FR catalogue filtering and universal
// search (M5-06; P-SH-09, R-UX-01, R-EXP-01).
// Ensures "cote d'ivoire" matches "Côte d’Ivoire" / "Côte d'Ivoire" and "ble" matches "Blé".

/** Strip Unicode combining diacritics, fold case, normalise apostrophes/hyphens, collapse spaces. */
export function normaliseSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/[\u2010-\u2015]/g, '-')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split a normalised search string into non-empty query tokens. */
export function searchTokens(raw: string): string[] {
  const norm = normaliseSearchText(raw);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}
