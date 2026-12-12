import {
  duplicateStatsIds,
  isoKey,
  metricsForCountry,
  topDivisionClubsFor,
} from './country-stats-projection';

describe('CountryStats projection', () => {
  it('normalizes ISO keys', () => {
    expect(isoKey(' cm ')).toBe('CM');
  });

  it('exposes canonical top-division clubs from the curated dataset', () => {
    expect(topDivisionClubsFor('CM')).toBe(14);
    expect(topDivisionClubsFor('NG')).toBe(20);
    expect(topDivisionClubsFor('ZZ')).toBeNull();
  });

  it('does not publish unverified raw counts as public metrics', () => {
    expect(metricsForCountry('CM')).toEqual({
      totalClubs: null,
      totalPlayers: null,
      totalDivisions: null,
      topDivisionClubs: 14,
    });
  });

  it('does not delete a canonical id even if it appeared as a duplicate', () => {
    const rows = [
      { _id: 'legacy-id', isoCode: 'CM' },
      { _id: 'country-id', isoCode: 'CM' },
    ];
    const ids = duplicateStatsIds(rows, new Map([['CM', 'country-id']]));
    expect(ids).toEqual(['legacy-id']);
  });
});
