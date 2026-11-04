import 'reflect-metadata';
import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';

// Load the service's .env from an absolute path BEFORE importing anything that
// reads process.env (the DataSource). This makes the seed work no matter the
// cwd it is launched from — e.g. `pnpm --filter competitions-service seed` runs
// from the monorepo root, where a plain `.env` lookup would find nothing.
dotenvConfig({ path: join(__dirname, '../../../../.env') });

import type { DataSource, Repository } from 'typeorm';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { connectionSource } = require('../../config/typeorm.config') as {
  connectionSource: DataSource;
};

import { SeasonOrmEntity } from '../postgres/entities/season.orm-entity';
import { CompetitionOrmEntity } from '../postgres/entities/competition.orm-entity';
import { StageOrmEntity } from '../postgres/entities/stage.orm-entity';
import { FixtureOrmEntity } from '../postgres/entities/fixture.orm-entity';
import { MatchOrmEntity } from '../postgres/entities/match.orm-entity';
import { MatchEventOrmEntity } from '../postgres/entities/match-event.orm-entity';
import { StandingOrmEntity } from '../postgres/entities/standing.orm-entity';
import { PlayerMatchStatisticOrmEntity } from '../postgres/entities/player-match-statistic.orm-entity';
import { TeamMatchStatisticOrmEntity } from '../postgres/entities/team-match-statistic.orm-entity';
import { MatchRefereeAssignmentOrmEntity } from '../postgres/entities/match-referee-assignment.orm-entity';
import { MatchLineupOrmEntity } from '../postgres/entities/match-lineup.orm-entity';
import { BracketTieOrmEntity } from '../postgres/entities/bracket-tie.orm-entity';
import { LeagueScheduleService } from '../../../application/services/league-schedule.service';
import { CupBracketService } from '../../../application/services/cup-bracket.service';
import {
  SEED_IDS,
  CLUBS,
  NATIONAL_TEAMS,
  LEAGUE_TEAM_IDS,
  REFEREE_IDS,
  playerId,
  PLAYERS_PER_CLUB,
} from './data/shared-ids.data';

/**
 * Seeds competitions-service with a FULL, richly-populated dataset:
 *  - An 8-team national league (ROUND_ROBIN) where every match is PLAYED
 *    (FINISHED) with varied scorelines, goal + assist events, team/player stats,
 *    a referee crew and lineups — producing complete standings, top scorers,
 *    top assists and form data.
 *  - An international competition (AFCON) group with 3 national teams playing a
 *    single round-robin, also finished, with its own standings.
 *  - A national CUP (single-elimination knockout) among the 8 league clubs:
 *    a full bracket tree (bracket_ties) with Quarter-finals → Semi-finals →
 *    Final, every tie played (one match each), winners propagated forward.
 *
 * All player/team/referee UUIDs come from shared-ids so they resolve against
 * teams-service. Data is deterministic (seeded RNG) and the seed is idempotent.
 */

// Team index lookup (league clubs) for mapping a teamId → its players.
const CLUB_INDEX_BY_ID = new Map(CLUBS.map((c) => [c.id, c.index]));

// Deterministic RNG (LCG) so re-runs produce identical data.
function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Pick `n` distinct forward/midfielder slots (attacking) for scorers. */
function attackingSlots(rand: () => number, n: number): number[] {
  // slots 5..10 are MID/FWD in the teams seed; bias scoring toward them.
  const pool = [10, 9, 8, 7, 6, 5, 4, 3];
  const chosen: number[] = [];
  for (let i = 0; i < pool.length && chosen.length < n; i++) {
    if (rand() < 0.7 || pool.length - i <= n - chosen.length) chosen.push(pool[i]);
  }
  return chosen.slice(0, n);
}

async function seed() {
  await connectionSource.initialize();
  console.log('🌱 Seeding competitions database (full dataset)...\n');

  const seasonRepo = connectionSource.getRepository(SeasonOrmEntity);
  const compRepo = connectionSource.getRepository(CompetitionOrmEntity);
  const stageRepo = connectionSource.getRepository(StageOrmEntity);
  const fixtureRepo = connectionSource.getRepository(FixtureOrmEntity);
  const matchRepo = connectionSource.getRepository(MatchOrmEntity);
  const eventRepo = connectionSource.getRepository(MatchEventOrmEntity);
  const standingRepo = connectionSource.getRepository(StandingOrmEntity);
  const playerStatRepo = connectionSource.getRepository(PlayerMatchStatisticOrmEntity);
  const teamStatRepo = connectionSource.getRepository(TeamMatchStatisticOrmEntity);
  const crewRepo = connectionSource.getRepository(MatchRefereeAssignmentOrmEntity);
  const lineupRepo = connectionSource.getRepository(MatchLineupOrmEntity);
  const tieRepo = connectionSource.getRepository(BracketTieOrmEntity);

  await cleanupSeededData(connectionSource);

  // ── 1. Season + competitions + stages ──────────────────────────────────────
  await seasonRepo.save({
    id: SEED_IDS.seasonId,
    code: '2026-NPFL',
    name: 'Season 2026',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
  } as never);

  await compRepo.save({
    id: SEED_IDS.competitionId,
    seasonId: SEED_IDS.seasonId,
    name: 'Nigeria Premier Football League',
    code: 'NPFL-2026',
    competitionType: 'LEAGUE',
    divisionLevel: 1,
    countryCode: 'NGA',
    federationId: SEED_IDS.federationId,
  } as never);
  await stageRepo.save({
    id: SEED_IDS.stageId,
    competitionId: SEED_IDS.competitionId,
    name: 'Regular Season',
    stageType: 'ROUND_ROBIN',
    sortOrder: 1,
    promotionSpots: 1,
    relegationSpots: 3,
  } as never);

  await compRepo.save({
    id: SEED_IDS.intlCompetitionId,
    seasonId: SEED_IDS.seasonId,
    name: 'Africa Cup of Nations 2026',
    code: 'AFCON-2026',
    competitionType: 'CUP',
    divisionLevel: 1,
    countryCode: null,
    federationId: SEED_IDS.federationId,
  } as never);
  await stageRepo.save({
    id: SEED_IDS.intlStageId,
    competitionId: SEED_IDS.intlCompetitionId,
    name: 'Group A',
    stageType: 'GROUP',
    sortOrder: 1,
    promotionSpots: 2,
    relegationSpots: 0,
  } as never);

  await compRepo.save({
    id: SEED_IDS.cupCompetitionId,
    seasonId: SEED_IDS.seasonId,
    name: 'Nigeria FA Cup 2026',
    code: 'NFACUP-2026',
    competitionType: 'CUP',
    divisionLevel: 1,
    countryCode: 'NGA',
    federationId: SEED_IDS.federationId,
  } as never);
  await stageRepo.save({
    id: SEED_IDS.cupStageId,
    competitionId: SEED_IDS.cupCompetitionId,
    name: 'Knockout',
    stageType: 'KNOCKOUT',
    sortOrder: 1,
    promotionSpots: 0,
    relegationSpots: 0,
  } as never);
  console.log('  ✓ season, competitions (NPFL + AFCON + FA Cup), stages');

  // ── 2. NPFL: full round-robin, every match played ──────────────────────────
  const leagueMatches = await seedRoundRobin(
    { fixtureRepo, matchRepo },
    SEED_IDS.stageId,
    LEAGUE_TEAM_IDS,
    new Date('2026-02-01'),
    1000,
  );
  console.log(`  ✓ NPFL: ${leagueMatches.length} matches played (full round-robin)`);

  // ── 3. AFCON group: 3 national teams, single round-robin ───────────────────
  const afconTeamIds = NATIONAL_TEAMS.map((n) => n.id);
  const afconMatches = await seedRoundRobin(
    { fixtureRepo, matchRepo },
    SEED_IDS.intlStageId,
    afconTeamIds,
    new Date('2026-07-01'),
    2000,
    false, // single round-robin (no return leg)
  );
  console.log(`  ✓ AFCON: ${afconMatches.length} group matches played`);

  // ── 4. FA Cup: single-elimination knockout among the 8 league clubs ────────
  const cupMatches = await seedCup(
    { fixtureRepo, matchRepo, tieRepo },
    SEED_IDS.cupStageId,
    LEAGUE_TEAM_IDS,
    new Date('2026-09-01'),
    3000,
  );
  console.log(`  ✓ FA Cup: ${cupMatches.length} knockout ties played (bracket built)`);

  // ── 5. Per-match detail (events, stats, crew, lineups) ─────────────────────
  // League + cup matches are club-vs-club (real seeded players), so both use
  // 'league' detail; AFCON is national teams (team-level stats only).
  await seedMatchDetail(
    { eventRepo, teamStatRepo, playerStatRepo, crewRepo, lineupRepo },
    [...leagueMatches, ...cupMatches],
    'league',
  );
  await seedMatchDetail(
    { eventRepo, teamStatRepo, playerStatRepo, crewRepo, lineupRepo },
    afconMatches,
    'afcon',
  );
  console.log('  ✓ events, team/player stats, crew and lineups for all matches');

  // ── 6. Standings for the round-robin stages (cup has none) ─────────────────
  await computeStandings(standingRepo, SEED_IDS.stageId, leagueMatches);
  await computeStandings(standingRepo, SEED_IDS.intlStageId, afconMatches);
  console.log('  ✓ standings computed for NPFL and AFCON group');

  console.log('\n✅ Competitions seed completed!');
  await connectionSource.destroy();
}

interface PlayedMatch {
  id: string;
  stageId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
}

/**
 * Generates fixtures + FINISHED matches for a round-robin over `teamIds`.
 * Scorelines are deterministic (seeded). Returns the played matches.
 */
async function seedRoundRobin(
  repos: { fixtureRepo: Repository<FixtureOrmEntity>; matchRepo: Repository<MatchOrmEntity> },
  stageId: string,
  teamIds: string[],
  firstKickOff: Date,
  rngSeed: number,
  homeAndAway = true,
): Promise<PlayedMatch[]> {
  const scheduler = new LeagueScheduleService();
  const schedule = homeAndAway
    ? scheduler.generateHomeAndAway(teamIds)
    : scheduler.generateSingleRoundRobin(teamIds);

  const byDay = new Map<number, typeof schedule>();
  for (const m of schedule) {
    const list = byDay.get(m.matchdayNumber) ?? [];
    list.push(m);
    byDay.set(m.matchdayNumber, list);
  }

  const rand = rng(rngSeed);

  // Save all fixtures first (bulk), then build + bulk-save all matches.
  const days = [...byDay.keys()].sort((a, b) => a - b);
  const fixtures = await repos.fixtureRepo.save(
    days.map((day) =>
      repos.fixtureRepo.create({
        stageId,
        matchdayNumber: day,
        label: `Matchday ${day}`,
        scheduledDate: new Date(firstKickOff.getTime() + (day - 1) * 7 * 86400000)
          .toISOString()
          .slice(0, 10),
      }),
    ),
    { chunk: 200 },
  );
  const fixtureByDay = new Map(days.map((day, i) => [day, fixtures[i]]));

  const toSave: MatchOrmEntity[] = [];
  const meta: Array<{
    homeTeamId: string;
    awayTeamId: string;
    homeScore: number;
    awayScore: number;
  }> = [];
  for (const day of days) {
    const fixture = fixtureByDay.get(day)!;
    for (const m of byDay.get(day)!) {
      // Varied scorelines 0..4, mild home advantage.
      const homeScore = Math.floor(rand() * 4 + (rand() < 0.5 ? 1 : 0));
      const awayScore = Math.floor(rand() * 3);
      const kickOff = new Date(firstKickOff.getTime() + (day - 1) * 7 * 86400000 + 18 * 3600000);
      toSave.push(
        repos.matchRepo.create({
          fixtureId: fixture.id,
          homeTeamId: m.homeTeamId,
          awayTeamId: m.awayTeamId,
          refereeId: REFEREE_IDS[Math.floor(rand() * REFEREE_IDS.length)],
          kickOff,
          homeScore,
          awayScore,
          status: 'FINISHED',
          attendance: 8000 + Math.floor(rand() * 40000),
        }),
      );
      meta.push({ homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId, homeScore, awayScore });
    }
  }

  const savedMatches = await repos.matchRepo.save(toSave, { chunk: 200 });
  return savedMatches.map((sm, i) => ({
    id: sm.id,
    stageId,
    homeTeamId: meta[i].homeTeamId,
    awayTeamId: meta[i].awayTeamId,
    homeScore: meta[i].homeScore,
    awayScore: meta[i].awayScore,
  }));
}

/**
 * Builds a single-elimination cup bracket over `teamIds`, persists every tie
 * (bracket_ties) and plays it round by round: each tie with two teams gets one
 * FINISHED match, its winner is recorded (winnerTeamId) and propagated into the
 * next tie's HOME/AWAY slot. Ties are linked via nextTieId. Since a knockout
 * cannot end level, drawn 90' are decided on penalties (home/away penalties set).
 *
 * Returns the played matches (club-vs-club) for match-detail seeding.
 */
async function seedCup(
  repos: {
    fixtureRepo: Repository<FixtureOrmEntity>;
    matchRepo: Repository<MatchOrmEntity>;
    tieRepo: Repository<BracketTieOrmEntity>;
  },
  stageId: string,
  teamIds: string[],
  firstKickOff: Date,
  rngSeed: number,
): Promise<PlayedMatch[]> {
  const planned = new CupBracketService().buildBracket(teamIds);
  const totalRounds = Math.max(...planned.map((p) => p.round));

  // 1. Persist all ties first (empty of winners/next links) to obtain ids.
  const savedTies = await repos.tieRepo.save(
    planned.map((p) =>
      repos.tieRepo.create({
        stageId,
        round: p.round,
        roundName: p.roundName,
        orderInRound: p.orderInRound,
        legs: 1,
        homeTeamId: p.homeTeamId,
        awayTeamId: p.awayTeamId,
      }),
    ),
    { chunk: 200 },
  );

  // Index ties by (round, orderInRound) and remember each plan's forward link.
  const tieByKey = new Map<string, BracketTieOrmEntity>();
  savedTies.forEach((t) => tieByKey.set(`${t.round}:${t.orderInRound}`, t));
  const key = (round: number, order: number) => `${round}:${order}`;

  // 2. Link nextTieId / nextSlot from the plan.
  planned.forEach((p, i) => {
    if (p.nextOrder != null && p.nextSlot) {
      const next = tieByKey.get(key(p.round + 1, p.nextOrder));
      if (next) {
        savedTies[i].nextTieId = next.id;
        savedTies[i].nextSlot = p.nextSlot;
      }
    }
  });

  const rand = rng(rngSeed);
  const played: PlayedMatch[] = [];

  // 3. Play round by round so winners feed forward into later ties.
  for (let round = 1; round <= totalRounds; round++) {
    const roundTies = savedTies
      .filter((t) => t.round === round)
      .sort((a, b) => a.orderInRound - b.orderInRound);

    for (const tie of roundTies) {
      // A tie may still be missing a team if a previous round wasn't decided
      // (shouldn't happen for a full 8-team bracket, but stay defensive).
      if (!tie.homeTeamId || !tie.awayTeamId) continue;

      const homeScore = Math.floor(rand() * 4);
      const awayScore = Math.floor(rand() * 4);
      let homePenalties: number | undefined;
      let awayPenalties: number | undefined;
      let winner: string;

      if (homeScore !== awayScore) {
        winner = homeScore > awayScore ? tie.homeTeamId : tie.awayTeamId;
      } else {
        // Penalty shootout to break the draw.
        homePenalties = 3 + Math.floor(rand() * 3); // 3..5
        awayPenalties = 3 + Math.floor(rand() * 3);
        if (homePenalties === awayPenalties) awayPenalties += rand() < 0.5 ? 1 : -1;
        winner = homePenalties > awayPenalties ? tie.homeTeamId : tie.awayTeamId;
      }

      // Fixture + match for this tie.
      const kickOff = new Date(firstKickOff.getTime() + (round - 1) * 14 * 86400000 + 19 * 3600000);
      const fixture = await repos.fixtureRepo.save(
        repos.fixtureRepo.create({
          stageId,
          matchdayNumber: round,
          label: `${tie.roundName}`,
          scheduledDate: kickOff.toISOString().slice(0, 10),
        }),
      );
      const match = await repos.matchRepo.save(
        repos.matchRepo.create({
          fixtureId: fixture.id,
          homeTeamId: tie.homeTeamId,
          awayTeamId: tie.awayTeamId,
          refereeId: REFEREE_IDS[Math.floor(rand() * REFEREE_IDS.length)],
          kickOff,
          homeScore,
          awayScore,
          homePenalties,
          awayPenalties,
          status: 'FINISHED',
          attendance: 12000 + Math.floor(rand() * 40000),
        }),
      );

      // Record the winner and push it into the next tie's slot.
      tie.winnerTeamId = winner;
      if (tie.nextTieId && tie.nextSlot) {
        const next = savedTies.find((t) => t.id === tie.nextTieId);
        if (next) {
          if (tie.nextSlot === 'HOME') next.homeTeamId = winner;
          else next.awayTeamId = winner;
        }
      }

      played.push({
        id: match.id,
        stageId,
        homeTeamId: tie.homeTeamId,
        awayTeamId: tie.awayTeamId,
        homeScore,
        awayScore,
      });
    }
  }

  // 4. Persist the resolved bracket (winners + advanced teams + links).
  await repos.tieRepo.save(savedTies, { chunk: 200 });

  return played;
}

/** For a team id, return the ids of `count` players (by slot) if it's a league club. */
function playersForTeam(teamId: string, count: number): string[] {
  const idx = CLUB_INDEX_BY_ID.get(teamId);
  if (idx === undefined) {
    // National team: derive pseudo-players from its own scheme is not seeded in
    // teams-service, so AFCON uses no player-level attribution (team stats only).
    return [];
  }
  const slots = Array.from({ length: Math.min(count, PLAYERS_PER_CLUB) }, (_, i) => i);
  return slots.map((s) => playerId(idx, s));
}

/**
 * Creates goal + assist events, team stats, player stats, a referee crew and
 * lineups for each played match. Goals are attributed to attacking players of
 * league clubs; AFCON (national teams) gets team-level detail only.
 */
async function seedMatchDetail(
  repos: {
    eventRepo: Repository<MatchEventOrmEntity>;
    teamStatRepo: Repository<TeamMatchStatisticOrmEntity>;
    playerStatRepo: Repository<PlayerMatchStatisticOrmEntity>;
    crewRepo: Repository<MatchRefereeAssignmentOrmEntity>;
    lineupRepo: Repository<MatchLineupOrmEntity>;
  },
  matches: PlayedMatch[],
  kind: 'league' | 'afcon',
): Promise<void> {
  // Accumulate every row across all matches, then bulk-save per entity. Saving
  // one row at a time over a remote RDS is far too slow (thousands of
  // round-trips); TypeORM chunks these arrays into batched multi-row INSERTs.
  const allEvents: MatchEventOrmEntity[] = [];
  const allTeamStats: TeamMatchStatisticOrmEntity[] = [];
  const allCrew: MatchRefereeAssignmentOrmEntity[] = [];
  const allLineups: MatchLineupOrmEntity[] = [];
  const allPlayerStats: PlayerMatchStatisticOrmEntity[] = [];

  for (const match of matches) {
    const rand = rng(3000 + hashId(match.id));

    // Goal + assist events per side.
    for (const side of ['home', 'away'] as const) {
      const teamId = side === 'home' ? match.homeTeamId : match.awayTeamId;
      const goals = side === 'home' ? match.homeScore : match.awayScore;
      const scorers = playersForTeam(teamId, PLAYERS_PER_CLUB);
      for (let g = 0; g < goals; g++) {
        const minute = 5 + Math.floor(rand() * 85);
        const scorer = scorers.length ? scorers[5 + Math.floor(rand() * 6)] : undefined;
        const assister = scorers.length ? scorers[3 + Math.floor(rand() * 5)] : undefined;
        allEvents.push(
          repos.eventRepo.create({
            matchId: match.id,
            eventType: 'GOAL',
            minute,
            teamId,
            playerId: scorer,
          }),
        );
        // ~55% of goals have an assist by a different player.
        if (assister && assister !== scorer && rand() < 0.55) {
          allEvents.push(
            repos.eventRepo.create({
              matchId: match.id,
              eventType: 'ASSIST',
              minute,
              teamId,
              playerId: assister,
              secondaryPlayerId: scorer,
            }),
          );
        }
      }
      // A yellow card in ~60% of matches per side.
      if (rand() < 0.6 && scorers.length) {
        allEvents.push(
          repos.eventRepo.create({
            matchId: match.id,
            eventType: 'YELLOW_CARD',
            minute: 20 + Math.floor(rand() * 70),
            teamId,
            playerId: scorers[Math.floor(rand() * scorers.length)],
          }),
        );
      }
    }

    // Team stats for both sides.
    const homePoss = 40 + Math.floor(rand() * 21); // 40-60
    allTeamStats.push(
      repos.teamStatRepo.create({
        matchId: match.id,
        teamId: match.homeTeamId,
        possession: homePoss,
        totalShots: 8 + Math.floor(rand() * 12),
        shotsOnTarget: 3 + Math.floor(rand() * 6),
        corners: 2 + Math.floor(rand() * 8),
        fouls: 6 + Math.floor(rand() * 10),
        offsides: Math.floor(rand() * 4),
      }),
      repos.teamStatRepo.create({
        matchId: match.id,
        teamId: match.awayTeamId,
        possession: 100 - homePoss,
        totalShots: 6 + Math.floor(rand() * 10),
        shotsOnTarget: 2 + Math.floor(rand() * 5),
        corners: 2 + Math.floor(rand() * 7),
        fouls: 6 + Math.floor(rand() * 10),
        offsides: Math.floor(rand() * 4),
      }),
    );

    // Referee crew: main + one assistant (rotated deterministically).
    allCrew.push(
      repos.crewRepo.create({
        matchId: match.id,
        refereeId: REFEREE_IDS[hashId(match.id) % REFEREE_IDS.length],
        role: 'MAIN',
        status: 'PUBLISHED',
      }),
      repos.crewRepo.create({
        matchId: match.id,
        refereeId: REFEREE_IDS[(hashId(match.id) + 1) % REFEREE_IDS.length],
        role: 'ASSISTANT_1',
        status: 'PUBLISHED',
      }),
    );

    // Player stats + lineups for league clubs only (national teams have no
    // seeded players). One stat row per starting XI player of each club.
    if (kind === 'league') {
      for (const side of ['home', 'away'] as const) {
        const teamId = side === 'home' ? match.homeTeamId : match.awayTeamId;
        const goalsFor = side === 'home' ? match.homeScore : match.awayScore;
        const idx = CLUB_INDEX_BY_ID.get(teamId)!;
        const goalSlots = attackingSlots(rng(4000 + hashId(match.id) + idx), goalsFor);
        for (let slot = 0; slot < PLAYERS_PER_CLUB; slot++) {
          const pid = playerId(idx, slot);
          const scored = goalSlots.filter((s) => s === slot).length;
          allLineups.push(
            repos.lineupRepo.create({
              matchId: match.id,
              teamId,
              playerId: pid,
              role: 'STARTER',
              isCaptain: slot === 5,
              isGoalkeeper: slot === 0,
              shirtNumber: slot + 1,
            }),
          );
          allPlayerStats.push(
            repos.playerStatRepo.create({
              matchId: match.id,
              teamId,
              playerId: pid,
              minutesPlayed: 90,
              goals: scored,
              assists: slot >= 3 && slot <= 8 && rand() < 0.2 ? 1 : 0,
              shotsOnTarget: slot >= 5 ? Math.floor(rand() * 4) : Math.floor(rand() * 2),
              shotsOffTarget: Math.floor(rand() * 3),
              passesCompleted: 20 + Math.floor(rand() * 40),
              passesTotal: 30 + Math.floor(rand() * 40),
              foulsCommitted: Math.floor(rand() * 3),
              foulsDrawn: Math.floor(rand() * 3),
              yellowCards: rand() < 0.1 ? 1 : 0,
              redCards: 0,
              distanceCoveredKm: Math.round((8 + rand() * 4) * 100) / 100,
            }),
          );
        }
      }
    }
  }

  // Bulk-save with chunking (multi-row INSERTs) — orders of magnitude faster.
  const CHUNK = 200;
  if (allEvents.length) await repos.eventRepo.save(allEvents, { chunk: CHUNK });
  if (allTeamStats.length) await repos.teamStatRepo.save(allTeamStats, { chunk: CHUNK });
  if (allCrew.length) await repos.crewRepo.save(allCrew, { chunk: CHUNK });
  if (allLineups.length) await repos.lineupRepo.save(allLineups, { chunk: CHUNK });
  if (allPlayerStats.length) await repos.playerStatRepo.save(allPlayerStats, { chunk: CHUNK });
}

/** Small stable hash of a uuid string → non-negative int. */
function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) & 0x7fffffff;
  return h;
}

/**
 * Removes all rows previously seeded for the seeded stages/competitions, in
 * FK-safe order, scoped to the fixed seed ids so unrelated data is untouched.
 */
async function cleanupSeededData(ds: DataSource): Promise<void> {
  // Resolve the target competitions BY CODE + by known id, so stale rows from
  // earlier seed runs that used a different id scheme are also removed (the
  // `code` column is UNIQUE, so a leftover would otherwise break the insert).
  const competitionCodes = ['NPFL-2026', 'AFCON-2026', 'NFACUP-2026'];
  const knownCompetitionIds = [
    SEED_IDS.competitionId,
    SEED_IDS.intlCompetitionId,
    SEED_IDS.cupCompetitionId,
  ];
  const seasonCodes = ['2026-NPFL'];
  const knownSeasonIds = [SEED_IDS.seasonId];

  const compRows: Array<{ competition_id: string }> = await ds.query(
    `SELECT competition_id FROM competitions WHERE code = ANY($1) OR competition_id = ANY($2)`,
    [competitionCodes, knownCompetitionIds],
  );
  const competitionIds = compRows.map((r) => r.competition_id);

  if (competitionIds.length > 0) {
    const stageRows: Array<{ stage_id: string }> = await ds.query(
      `SELECT stage_id FROM stages WHERE competition_id = ANY($1)`,
      [competitionIds],
    );
    const stageIds = stageRows.map((r) => r.stage_id);

    if (stageIds.length > 0) {
      const matchSubquery = `
        SELECT m.match_id FROM matches m
        JOIN fixtures f ON f.fixture_id = m.fixture_id
        WHERE f.stage_id = ANY($1)
      `;
      for (const table of [
        'player_match_statistic',
        'team_match_statistics',
        'match_referee_assignments',
        'match_lineups',
        'match_events',
      ]) {
        await ds.query(`DELETE FROM ${table} WHERE match_id IN (${matchSubquery})`, [stageIds]);
      }
      await ds.query('DELETE FROM standings WHERE stage_id = ANY($1)', [stageIds]);
      await ds.query('DELETE FROM bracket_ties WHERE stage_id = ANY($1)', [stageIds]);
      await ds.query(
        `DELETE FROM matches WHERE fixture_id IN (SELECT fixture_id FROM fixtures WHERE stage_id = ANY($1))`,
        [stageIds],
      );
      await ds.query('DELETE FROM fixtures WHERE stage_id = ANY($1)', [stageIds]);
      await ds.query('DELETE FROM stages WHERE stage_id = ANY($1)', [stageIds]);
    }
    await ds.query('DELETE FROM competitions WHERE competition_id = ANY($1)', [competitionIds]);
  }

  // The season is shared/upserted by id, so we don't delete it here; but if a
  // stale season with the same unique code but a different id exists, remove it.
  await ds.query(`DELETE FROM seasons WHERE code = ANY($1) AND season_id <> ALL($2)`, [
    seasonCodes,
    knownSeasonIds,
  ]);
  console.log('  ✓ cleaned previously seeded rows');
}

/** Computes and saves standings for a stage from its played matches. */
async function computeStandings(
  standingRepo: Repository<StandingOrmEntity>,
  stageId: string,
  matches: PlayedMatch[],
) {
  const stats = new Map<
    string,
    { played: number; won: number; drawn: number; lost: number; gf: number; ga: number }
  >();
  const ensure = (t: string) => {
    if (!stats.has(t)) stats.set(t, { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0 });
    return stats.get(t)!;
  };
  for (const m of matches) {
    const h = ensure(m.homeTeamId);
    const a = ensure(m.awayTeamId);
    h.played++;
    a.played++;
    h.gf += m.homeScore;
    h.ga += m.awayScore;
    a.gf += m.awayScore;
    a.ga += m.homeScore;
    if (m.homeScore > m.awayScore) {
      h.won++;
      a.lost++;
    } else if (m.homeScore < m.awayScore) {
      a.won++;
      h.lost++;
    } else {
      h.drawn++;
      a.drawn++;
    }
  }
  const rows = [...stats.entries()].map(([teamId, s]) => ({
    stageId,
    teamId,
    played: s.played,
    won: s.won,
    drawn: s.drawn,
    lost: s.lost,
    goalsFor: s.gf,
    goalsAgainst: s.ga,
    goalDifference: s.gf - s.ga,
    points: s.won * 3 + s.drawn,
  }));
  rows.sort(
    (a, b) => b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor,
  );
  rows.forEach((r, i) => ((r as { position?: number }).position = i + 1));
  await standingRepo.save(rows as never);
}

seed().catch((err) => {
  console.error('❌ Competitions seed failed:', err);
  process.exit(1);
});
