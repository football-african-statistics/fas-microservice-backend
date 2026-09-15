import { Injectable } from '@nestjs/common';

export interface PlannedTie {
  round: number;
  roundName: string;
  orderInRound: number;
  homeTeamId?: string;
  awayTeamId?: string;
  /** index of the tie in the next round this winner feeds into */
  nextOrder?: number;
  nextSlot?: 'HOME' | 'AWAY';
}

/**
 * Builds a single-elimination bracket tree from a list of teams.
 *
 * - The bracket size is the next power of two >= number of teams; missing
 *   slots are byes.
 * - Standard seeding (1 vs N, 2 vs N-1, ...) so byes are spread across the
 *   bracket and top seeds don't meet early.
 * - A team drawn against a bye is auto-advanced: it is pre-placed into its
 *   round-2 tie and its round-1 tie is skipped.
 * - Every non-final tie is linked to the next-round tie (nextOrder + slot).
 */
@Injectable()
export class CupBracketService {
  buildBracket(teamIds: string[]): PlannedTie[] {
    const teams = [...new Set(teamIds)];
    if (teams.length < 2) return [];

    const size = this.nextPowerOfTwo(teams.length);
    const totalRounds = Math.log2(size);

    // Seed positions: standard bracket seeding order for `size` slots.
    const seedOrder = this.seedPositions(size);
    // Fill slots with teams by seed; leftover slots are byes (undefined).
    const slots: (string | undefined)[] = seedOrder.map((seedIdx) =>
      seedIdx <= teams.length ? teams[seedIdx - 1] : undefined,
    );

    const ties: PlannedTie[] = [];

    // Build round 1 from adjacent slot pairs.
    const firstRoundCount = size / 2;
    for (let i = 0; i < firstRoundCount; i++) {
      const home = slots[i * 2];
      const away = slots[i * 2 + 1];
      const nextOrder = Math.floor(i / 2);
      const nextSlot: 'HOME' | 'AWAY' = i % 2 === 0 ? 'HOME' : 'AWAY';

      ties.push({
        round: 1,
        roundName: this.roundName(1, totalRounds),
        orderInRound: i,
        homeTeamId: home,
        awayTeamId: away,
        nextOrder: totalRounds > 1 ? nextOrder : undefined,
        nextSlot: totalRounds > 1 ? nextSlot : undefined,
      });
    }

    // Build subsequent rounds (empty ties, linked forward).
    for (let round = 2; round <= totalRounds; round++) {
      const count = size / Math.pow(2, round);
      for (let i = 0; i < count; i++) {
        const isFinal = round === totalRounds;
        ties.push({
          round,
          roundName: this.roundName(round, totalRounds),
          orderInRound: i,
          nextOrder: isFinal ? undefined : Math.floor(i / 2),
          nextSlot: isFinal ? undefined : i % 2 === 0 ? 'HOME' : 'AWAY',
        });
      }
    }

    // Auto-advance byes: a round-1 tie with exactly one team places that team
    // into its round-2 destination slot, and is itself resolved.
    if (totalRounds > 1) {
      for (const tie of ties.filter((t) => t.round === 1)) {
        const present = tie.homeTeamId ?? tie.awayTeamId;
        const hasBye = (tie.homeTeamId && !tie.awayTeamId) || (!tie.homeTeamId && tie.awayTeamId);
        if (hasBye && present && tie.nextOrder != null) {
          const next = ties.find((t) => t.round === 2 && t.orderInRound === tie.nextOrder);
          if (next) {
            if (tie.nextSlot === 'HOME') next.homeTeamId = present;
            else next.awayTeamId = present;
          }
        }
      }
    }

    return ties;
  }

  private nextPowerOfTwo(n: number): number {
    let p = 1;
    while (p < n) p *= 2;
    return p;
  }

  /** Standard single-elimination seed positions for a bracket of `size`. */
  private seedPositions(size: number): number[] {
    let rounds: number[] = [1, 2];
    while (rounds.length < size) {
      const next: number[] = [];
      const sum = rounds.length * 2 + 1;
      for (const s of rounds) {
        next.push(s);
        next.push(sum - s);
      }
      rounds = next;
    }
    return rounds;
  }

  private roundName(round: number, totalRounds: number): string {
    const fromEnd = totalRounds - round; // 0 = final
    switch (fromEnd) {
      case 0:
        return 'Final';
      case 1:
        return 'Semi-final';
      case 2:
        return 'Quarter-final';
      case 3:
        return 'Round of 16';
      case 4:
        return 'Round of 32';
      default:
        return `Round ${round}`;
    }
  }
}
