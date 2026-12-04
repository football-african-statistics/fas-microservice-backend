import { HybridService, Qualifier } from './hybrid.service';

/**
 * Focused unit tests for HybridService.crossSeed — a pure function that orders
 * qualifiers for the knockout. The repo/service dependencies are not used by
 * crossSeed, so the service is instantiated with stubs.
 */
describe('HybridService.crossSeed', () => {
  let service: HybridService;

  beforeEach(() => {
    service = new HybridService(
      null as any,
      null as any,
      null as any,
      null as any,
      null as any,
      null as any,
      null as any,
    );
  });

  const q = (teamId: string, groupOrder: number, position: number): Qualifier => ({
    teamId,
    groupOrder,
    groupName: `G${groupOrder}`,
    position,
  });

  it('cross-seeds winners and runners-up so a group winner does not meet its own runner-up first', () => {
    // 2 groups (A=order0, B=order1), 2 qualifiers each
    const qualifiers = [q('1A', 0, 1), q('2A', 0, 2), q('1B', 1, 1), q('2B', 1, 2)];
    const seeded = service.crossSeed(qualifiers);

    // winners first by group order, runners shifted by one group:
    // winners = [1A, 1B]; runners shifted = [2B, 2A]
    // interleaved => 1A, 2B, 1B, 2A
    expect(seeded).toEqual(['1A', '2B', '1B', '2A']);

    // 1A is paired against 2B (first bracket slot pair), not its own 2A
    expect(seeded[0]).toBe('1A');
    expect(seeded[1]).toBe('2B');
    expect(seeded[1]).not.toBe('2A');
  });

  it('orders winners by group order before interleaving', () => {
    const qualifiers = [q('1B', 1, 1), q('1A', 0, 1), q('2A', 0, 2), q('2B', 1, 2)];
    const seeded = service.crossSeed(qualifiers);
    // winners sorted -> 1A (order0) then 1B (order1)
    expect(seeded[0]).toBe('1A');
    expect(seeded[2]).toBe('1B');
  });

  it('appends extra qualifiers (position > 2) after the seeded winners/runners', () => {
    const qualifiers = [
      q('1A', 0, 1),
      q('2A', 0, 2),
      q('3A', 0, 3),
      q('1B', 1, 1),
      q('2B', 1, 2),
      q('3B', 1, 3),
    ];
    const seeded = service.crossSeed(qualifiers);
    // first four are the seeded winners/runners
    expect(seeded.slice(0, 4)).toEqual(['1A', '2B', '1B', '2A']);
    // extras (position 3) appended, ordered by position then group
    expect(seeded.slice(4).sort()).toEqual(['3A', '3B'].sort());
    expect(seeded).toHaveLength(6);
  });

  it('handles four groups', () => {
    const qualifiers = [
      q('1A', 0, 1),
      q('2A', 0, 2),
      q('1B', 1, 1),
      q('2B', 1, 2),
      q('1C', 2, 1),
      q('2C', 2, 2),
      q('1D', 3, 1),
      q('2D', 3, 2),
    ];
    const seeded = service.crossSeed(qualifiers);
    // winners [1A,1B,1C,1D], runners shifted by one -> [2B,2C,2D,2A]
    expect(seeded).toEqual(['1A', '2B', '1B', '2C', '1C', '2D', '1D', '2A']);
    expect(seeded).toHaveLength(8);
  });
});
