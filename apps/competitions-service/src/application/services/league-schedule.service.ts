import { Injectable } from '@nestjs/common';

export interface ScheduledMatch {
  matchdayNumber: number;
  homeTeamId: string;
  awayTeamId: string;
}

/**
 * Generates a round-robin (league) schedule using the circle method (Berger
 * tables). Produces a full home-and-away calendar:
 *   - N teams (even): N-1 matchdays for the first leg, N/2 matches each.
 *   - N teams (odd): a "bye" is added, so one team rests each matchday.
 *   - Second leg mirrors the first with home/away reversed, on matchdays
 *     (N-1)+1 .. 2*(N-1).
 */
@Injectable()
export class LeagueScheduleService {
  generateHomeAndAway(teamIds: string[]): ScheduledMatch[] {
    const teams = [...new Set(teamIds)]; // dedupe defensively
    if (teams.length < 2) return [];

    // Odd number of teams → add a placeholder "bye".
    const BYE = '__BYE__';
    const list = teams.length % 2 === 0 ? [...teams] : [...teams, BYE];

    const n = list.length;
    const rounds = n - 1;
    const half = n / 2;

    // Fixed first slot; the rest rotate clockwise each round (circle method).
    const rotating = list.slice(1);
    const firstLeg: ScheduledMatch[] = [];

    for (let round = 0; round < rounds; round++) {
      const dayNumber = round + 1;
      const dayTeams = [list[0], ...rotating];

      for (let i = 0; i < half; i++) {
        const a = dayTeams[i];
        const b = dayTeams[n - 1 - i];
        if (a === BYE || b === BYE) continue;

        // Alternate home/away by round to balance host distribution.
        const [home, away] = round % 2 === 0 ? [a, b] : [b, a];
        firstLeg.push({ matchdayNumber: dayNumber, homeTeamId: home, awayTeamId: away });
      }

      // Rotate: move the last element to the front of the rotating array.
      rotating.unshift(rotating.pop() as string);
    }

    // Second leg: same pairings, reversed venue, on subsequent matchdays.
    const secondLeg: ScheduledMatch[] = firstLeg.map((m) => ({
      matchdayNumber: m.matchdayNumber + rounds,
      homeTeamId: m.awayTeamId,
      awayTeamId: m.homeTeamId,
    }));

    return [...firstLeg, ...secondLeg];
  }

  /**
   * Generates a single round-robin schedule (each pair meets exactly once),
   * using the same circle method as the first leg of {@link generateHomeAndAway}.
   * Useful for group stages (e.g. AFCON groups) where teams play once.
   */
  generateSingleRoundRobin(teamIds: string[]): ScheduledMatch[] {
    const teams = [...new Set(teamIds)];
    if (teams.length < 2) return [];

    const BYE = '__BYE__';
    const list = teams.length % 2 === 0 ? [...teams] : [...teams, BYE];

    const n = list.length;
    const rounds = n - 1;
    const half = n / 2;

    const rotating = list.slice(1);
    const schedule: ScheduledMatch[] = [];

    for (let round = 0; round < rounds; round++) {
      const dayNumber = round + 1;
      const dayTeams = [list[0], ...rotating];

      for (let i = 0; i < half; i++) {
        const a = dayTeams[i];
        const b = dayTeams[n - 1 - i];
        if (a === BYE || b === BYE) continue;

        const [home, away] = round % 2 === 0 ? [a, b] : [b, a];
        schedule.push({ matchdayNumber: dayNumber, homeTeamId: home, awayTeamId: away });
      }

      rotating.unshift(rotating.pop() as string);
    }

    return schedule;
  }
}
