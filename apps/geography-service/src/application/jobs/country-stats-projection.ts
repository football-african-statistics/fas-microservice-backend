import { TOP_DIVISION_CLUBS } from '@infrastructure/persistence/seeds/data/top-division-clubs.data';

export interface CountryStatsCounters {
  totalClubs: number | null;
  totalPlayers: number | null;
  totalDivisions: number | null;
  topDivisionClubs?: number | null;
}

export interface CountryStatsProjectionRow extends CountryStatsCounters {
  _id: string;
  isoCode: string;
  updatedAt?: Date;
}

export function isoKey(isoCode?: string | null): string {
  return String(isoCode ?? '')
    .trim()
    .toUpperCase();
}

/**
 * Clubs in the men's top-division league for a country.
 *
 * This is a curated, season-specific metric; it is not the total number of
 * clubs registered in the country. `null` means the dataset has no entry.
 */
export function topDivisionClubsFor(isoCode?: string | null): number | null {
  const iso = isoKey(isoCode);
  const entry = TOP_DIVISION_CLUBS[iso];
  return Number.isFinite(Number(entry?.clubs)) ? Number(entry.clubs) : null;
}

/**
 * Metrics published by CountryStats.
 *
 * Only topDivisionClubs is currently verified. totalClubs/totalPlayers come
 * from a dirty operational table and totalDivisions has no curated pyramid,
 * so they are explicitly unknown rather than a misleading zero or a stale
 * positive value. They will be populated after the audited cleanup.
 */
export function metricsForCountry(isoCode?: string | null): CountryStatsCounters {
  return {
    totalClubs: null,
    totalPlayers: null,
    totalDivisions: null,
    topDivisionClubs: topDivisionClubsFor(isoCode),
  };
}

/**
 * Ids of legacy duplicate documents for a known country ISO.
 * Unknown/orphan ids are deliberately left untouched for an audited cleanup.
 */
export function duplicateStatsIds(
  rows: Array<{ _id: string; isoCode?: string | null }>,
  canonicalIdByIso: Map<string, string>,
): string[] {
  const ids: string[] = [];
  for (const row of rows) {
    const canonicalId = canonicalIdByIso.get(isoKey(row.isoCode));
    if (canonicalId && row._id !== canonicalId) ids.push(row._id);
  }
  return ids;
}
