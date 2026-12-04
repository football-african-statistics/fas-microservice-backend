import { LeagueScheduleService, ScheduledMatch } from './league-schedule.service';

describe('LeagueScheduleService (round-robin / Berger)', () => {
  let service: LeagueScheduleService;

  beforeEach(() => {
    service = new LeagueScheduleService();
  });

  const key = (m: ScheduledMatch) => `${m.homeTeamId}-${m.awayTeamId}`;

  it('returns empty for fewer than 2 teams', () => {
    expect(service.generateHomeAndAway([])).toEqual([]);
    expect(service.generateHomeAndAway(['a'])).toEqual([]);
  });

  it('schedules a single home-and-away for 2 teams (2 matches, 2 matchdays)', () => {
    const s = service.generateHomeAndAway(['a', 'b']);
    expect(s).toHaveLength(2);
    // one leg each way
    const keys = s.map(key).sort();
    expect(keys).toEqual(['a-b', 'b-a'].sort());
    expect(new Set(s.map((m) => m.matchdayNumber))).toEqual(new Set([1, 2]));
  });

  it('generates N*(N-1) matches for even N (each pair twice)', () => {
    const teams = ['a', 'b', 'c', 'd'];
    const s = service.generateHomeAndAway(teams);
    // 4 teams -> 4*3 = 12 matches total (home and away)
    expect(s).toHaveLength(12);
    // matchdays: 2*(N-1) = 6, each with N/2 = 2 matches
    const days = new Set(s.map((m) => m.matchdayNumber));
    expect(days.size).toBe(6);
    for (let d = 1; d <= 6; d++) {
      expect(s.filter((m) => m.matchdayNumber === d)).toHaveLength(2);
    }
  });

  it('every ordered pair appears exactly once (home and away distinct)', () => {
    const teams = ['a', 'b', 'c', 'd'];
    const s = service.generateHomeAndAway(teams);
    const keys = s.map(key);
    expect(new Set(keys).size).toBe(keys.length); // no duplicate ordered pairing
    // each unordered pair appears twice (once each venue)
    expect(keys).toContain('a-b');
    expect(keys).toContain('b-a');
  });

  it('second leg mirrors the first with venues reversed', () => {
    const teams = ['a', 'b', 'c', 'd'];
    const s = service.generateHomeAndAway(teams);
    const rounds = teams.length - 1; // 3
    const firstLeg = s.filter((m) => m.matchdayNumber <= rounds);
    const secondLeg = s.filter((m) => m.matchdayNumber > rounds);
    expect(firstLeg).toHaveLength(6);
    expect(secondLeg).toHaveLength(6);
    for (const m of firstLeg) {
      const mirror = secondLeg.find(
        (x) => x.homeTeamId === m.awayTeamId && x.awayTeamId === m.homeTeamId,
      );
      expect(mirror).toBeDefined();
      expect(mirror!.matchdayNumber).toBe(m.matchdayNumber + rounds);
    }
  });

  it('handles odd N with a bye (no __BYE__ leaks, one team rests per matchday)', () => {
    const teams = ['a', 'b', 'c'];
    const s = service.generateHomeAndAway(teams);
    // no placeholder team leaks into the schedule
    expect(s.every((m) => m.homeTeamId !== '__BYE__' && m.awayTeamId !== '__BYE__')).toBe(true);
    // 3 teams -> 3*2 = 6 matches total
    expect(s).toHaveLength(6);
    // each unordered pair twice
    const keys = s.map(key);
    expect(new Set(keys).size).toBe(6);
  });

  it('dedupes repeated team ids defensively', () => {
    const s = service.generateHomeAndAway(['a', 'a', 'b']);
    expect(s).toHaveLength(2); // treated as 2 teams
  });
});
