import { CupBracketService, PlannedTie } from './cup-bracket.service';

describe('CupBracketService (single-elimination bracket)', () => {
  let service: CupBracketService;

  beforeEach(() => {
    service = new CupBracketService();
  });

  const round = (ties: PlannedTie[], r: number) => ties.filter((t) => t.round === r);

  it('returns empty for fewer than 2 teams', () => {
    expect(service.buildBracket([])).toEqual([]);
    expect(service.buildBracket(['a'])).toEqual([]);
  });

  it('builds a full bracket for a power-of-two field (8 teams)', () => {
    const teams = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
    const ties = service.buildBracket(teams);
    // 4 quarters + 2 semis + 1 final = 7 ties
    expect(ties).toHaveLength(7);
    expect(round(ties, 1)).toHaveLength(4);
    expect(round(ties, 2)).toHaveLength(2);
    expect(round(ties, 3)).toHaveLength(1);
    // round names
    expect(round(ties, 1)[0].roundName).toBe('Quarter-final');
    expect(round(ties, 2)[0].roundName).toBe('Semi-final');
    expect(round(ties, 3)[0].roundName).toBe('Final');
  });

  it('first-round ties are fully populated (no byes) when N is a power of two', () => {
    const teams = ['t1', 't2', 't3', 't4'];
    const ties = service.buildBracket(teams);
    for (const t of round(ties, 1)) {
      expect(t.homeTeamId).toBeDefined();
      expect(t.awayTeamId).toBeDefined();
    }
  });

  it('seeds top and bottom seed apart (1 vs lowest in first tie)', () => {
    const teams = ['t1', 't2', 't3', 't4'];
    const ties = service.buildBracket(teams);
    const first = round(ties, 1).find((t) => t.orderInRound === 0)!;
    // standard seeding: slot order [1,4,3,2] -> first tie is seed1 vs seed4
    expect(first.homeTeamId).toBe('t1');
    expect(first.awayTeamId).toBe('t4');
  });

  it('pads non-power-of-two fields to the next power of two with byes', () => {
    const teams = ['t1', 't2', 't3', 't4', 't5', 't6']; // 6 -> bracket of 8
    const ties = service.buildBracket(teams);
    expect(ties).toHaveLength(7); // still an 8-slot bracket
    // exactly 2 byes -> 2 first-round ties with a single team
    const firstRound = round(ties, 1);
    const byeTies = firstRound.filter(
      (t) => (t.homeTeamId && !t.awayTeamId) || (!t.homeTeamId && t.awayTeamId),
    );
    expect(byeTies).toHaveLength(2);
  });

  it('auto-advances a bye team into its round-2 slot', () => {
    const teams = ['t1', 't2', 't3', 't4', 't5', 't6'];
    const ties = service.buildBracket(teams);
    // top seed t1 gets a bye and should already appear in a round-2 tie
    const r2 = round(ties, 2);
    const placed = r2.some((t) => t.homeTeamId === 't1' || t.awayTeamId === 't1');
    expect(placed).toBe(true);
  });

  it('links every non-final tie forward with a slot', () => {
    const ties = service.buildBracket(['t1', 't2', 't3', 't4']);
    const final = ties.find((t) => t.roundName === 'Final')!;
    expect(final.nextOrder).toBeUndefined();
    expect(final.nextSlot).toBeUndefined();
    for (const t of ties.filter((x) => x.roundName !== 'Final')) {
      expect(t.nextOrder).toBeDefined();
      expect(['HOME', 'AWAY']).toContain(t.nextSlot);
    }
  });
});
