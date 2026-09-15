import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { StandingOrmEntity } from '@infrastructure/persistence/postgres/entities/standing.orm-entity';
import { BracketTieOrmEntity } from '@infrastructure/persistence/postgres/entities/bracket-tie.orm-entity';
import { LeagueScheduleService } from './league-schedule.service';
import { CupBracketService } from './cup-bracket.service';

export interface GroupInput {
  name: string;
  teamIds: string[];
  qualifiers?: number; // top N that advance; default 2
}

export interface Qualifier {
  teamId: string;
  groupOrder: number; // stage sortOrder of the group (0-based)
  groupName: string;
  position: number; // 1-based position within the group
}

/**
 * Orchestrates a hybrid competition: several GROUP stages (each a mini round-
 * robin league) followed by a KNOCKOUT stage seeded with the qualifiers.
 * Reuses LeagueScheduleService (groups) and, elsewhere, CupBracketService (KO).
 */
@Injectable()
export class HybridService {
  private readonly logger = new Logger(HybridService.name);

  constructor(
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(StandingOrmEntity)
    private readonly standingRepo: Repository<StandingOrmEntity>,
    @InjectRepository(BracketTieOrmEntity)
    private readonly tieRepo: Repository<BracketTieOrmEntity>,
    private readonly leagueSchedule: LeagueScheduleService,
    private readonly cupBracket: CupBracketService,
  ) {}

  /**
   * Creates one GROUP stage per group and generates its round-robin schedule
   * (single round-robin, one fixture per matchday, SCHEDULED matches).
   */
  async generateGroups(competitionId: string, groups: GroupInput[]): Promise<StageOrmEntity[]> {
    if (groups.length === 0) throw new BadRequestException('At least one group is required');

    const created: StageOrmEntity[] = [];
    for (let g = 0; g < groups.length; g++) {
      const group = groups[g];
      const stage = await this.stageRepo.save(
        this.stageRepo.create({
          competitionId,
          name: group.name,
          stageType: 'GROUP',
          sortOrder: g,
          promotionSpots: group.qualifiers ?? 2,
        }),
      );

      const scheduled = this.leagueSchedule.generateHomeAndAway(group.teamIds);
      // Groups play a single round-robin: keep only the first leg.
      const firstLegDays =
        new Set(group.teamIds).size % 2 === 0
          ? new Set(group.teamIds).size - 1
          : new Set(group.teamIds).size;
      const firstLeg = scheduled.filter((m) => m.matchdayNumber <= firstLegDays);

      const byDay = new Map<number, typeof firstLeg>();
      for (const m of firstLeg) {
        const list = byDay.get(m.matchdayNumber) ?? [];
        list.push(m);
        byDay.set(m.matchdayNumber, list);
      }
      for (const day of [...byDay.keys()].sort((a, b) => a - b)) {
        const fixture = await this.fixtureRepo.save(
          this.fixtureRepo.create({
            stageId: stage.id,
            matchdayNumber: day,
            label: `${group.name} - Matchday ${day}`,
          }),
        );
        await this.matchRepo.save(
          byDay.get(day)!.map((m) =>
            this.matchRepo.create({
              fixtureId: fixture.id,
              homeTeamId: m.homeTeamId,
              awayTeamId: m.awayTeamId,
              status: 'SCHEDULED',
            }),
          ),
        );
      }
      created.push(stage);
      this.logger.log(`Created group "${group.name}" (${group.teamIds.length} teams)`);
    }
    return created;
  }

  /** GROUP stages of a competition, ordered by sortOrder. */
  async getGroupStages(competitionId: string): Promise<StageOrmEntity[]> {
    return this.stageRepo.find({
      where: { competitionId, stageType: 'GROUP' },
      order: { sortOrder: 'ASC' },
    });
  }

  /**
   * Reads each group's standings and returns the top `promotionSpots` teams per
   * group as qualifiers, tagged with their group and 1-based position.
   */
  async getQualifiers(competitionId: string): Promise<Qualifier[]> {
    const groups = await this.getGroupStages(competitionId);
    const qualifiers: Qualifier[] = [];

    for (const group of groups) {
      const topN = group.promotionSpots > 0 ? group.promotionSpots : 2;
      const standings = await this.standingRepo.find({
        where: { stageId: group.id },
        order: { points: 'DESC', goalDifference: 'DESC', goalsFor: 'DESC' },
        take: topN,
      });
      standings.forEach((s, idx) => {
        qualifiers.push({
          teamId: s.teamId,
          groupOrder: group.sortOrder,
          groupName: group.name,
          position: idx + 1,
        });
      });
    }
    return qualifiers;
  }

  /** True when every match in every group stage is FINISHED. */
  async isGroupStageComplete(competitionId: string): Promise<boolean> {
    const groups = await this.getGroupStages(competitionId);
    if (groups.length === 0) return false;

    for (const group of groups) {
      const fixtures = await this.fixtureRepo.find({ where: { stageId: group.id } });
      const fixtureIds = fixtures.map((f) => f.id);
      if (fixtureIds.length === 0) return false;
      const pending = await this.matchRepo
        .createQueryBuilder('m')
        .where('m.fixture_id IN (:...ids)', { ids: fixtureIds })
        .andWhere("m.status <> 'FINISHED'")
        .getCount();
      if (pending > 0) return false;
    }
    return true;
  }

  /**
   * Orders qualifiers for the knockout with standard cross-seeding:
   * group winners first (by group order), then runners-up in a shifted order so
   * a group's winner does not meet its own runner-up in the first round.
   * Produces a flat team list ready for the bracket generator.
   */
  crossSeed(qualifiers: Qualifier[]): string[] {
    const winners = qualifiers
      .filter((q) => q.position === 1)
      .sort((a, b) => a.groupOrder - b.groupOrder);
    const runners = qualifiers
      .filter((q) => q.position === 2)
      .sort((a, b) => a.groupOrder - b.groupOrder);

    // Shift runners-up by one group so 1A faces 2B, 1B faces 2C, etc.
    const shifted = runners.map((_, i) => runners[(i + 1) % runners.length]);

    const seeded: string[] = [];
    const n = Math.max(winners.length, shifted.length);
    for (let i = 0; i < n; i++) {
      if (winners[i]) seeded.push(winners[i].teamId);
      if (shifted[i]) seeded.push(shifted[i].teamId);
    }

    // Any additional qualifiers (position > 2) appended after.
    const extra = qualifiers
      .filter((q) => q.position > 2)
      .sort((a, b) => a.position - b.position || a.groupOrder - b.groupOrder)
      .map((q) => q.teamId);

    return [...seeded, ...extra];
  }

  /**
   * Creates the KNOCKOUT stage for the competition (if not present) and builds
   * its bracket from the group-stage qualifiers, cross-seeded. Idempotent: if a
   * knockout stage with ties already exists, it is not regenerated.
   * Returns the created/reused knockout stage, or null if there are no
   * qualifiers yet.
   */
  async generateKnockout(competitionId: string): Promise<StageOrmEntity | null> {
    const qualifiers = await this.getQualifiers(competitionId);
    if (qualifiers.length < 2) return null;

    // Find or create the knockout stage (placed after the groups).
    let koStage = await this.stageRepo.findOne({
      where: { competitionId, stageType: 'KNOCKOUT' },
    });
    if (koStage) {
      const existingTies = await this.tieRepo.count({ where: { stageId: koStage.id } });
      if (existingTies > 0) return koStage; // already generated
    } else {
      const groups = await this.getGroupStages(competitionId);
      koStage = await this.stageRepo.save(
        this.stageRepo.create({
          competitionId,
          name: 'Knockout',
          stageType: 'KNOCKOUT',
          sortOrder: groups.length,
        }),
      );
    }

    const seededTeamIds = this.crossSeed(qualifiers);
    const planned = this.cupBracket.buildBracket(seededTeamIds);

    // Persist ties (pass 1) then link next-tie pointers (pass 2).
    const saved = await this.tieRepo.save(
      planned.map((p) =>
        this.tieRepo.create({
          stageId: koStage!.id,
          round: p.round,
          roundName: p.roundName,
          orderInRound: p.orderInRound,
          legs: 1,
          homeTeamId: p.homeTeamId,
          awayTeamId: p.awayTeamId,
        }),
      ),
    );
    const byKey = new Map<string, BracketTieOrmEntity>();
    for (const t of saved) byKey.set(`${t.round}:${t.orderInRound}`, t);
    for (const p of planned) {
      if (p.nextOrder == null) continue;
      const tie = byKey.get(`${p.round}:${p.orderInRound}`)!;
      const next = byKey.get(`${p.round + 1}:${p.nextOrder}`);
      if (next) {
        tie.nextTieId = next.id;
        tie.nextSlot = p.nextSlot;
      }
    }
    await this.tieRepo.save([...byKey.values()]);

    // First-round matches for ties with both teams.
    const totalRounds = Math.max(...planned.map((p) => p.round));
    const round1 = saved.filter((t) => t.round === 1 && t.homeTeamId && t.awayTeamId);
    if (round1.length > 0) {
      const fixture = await this.fixtureRepo.save(
        this.fixtureRepo.create({
          stageId: koStage.id,
          matchdayNumber: 1,
          label: round1[0].roundName,
        }),
      );
      await this.matchRepo.save(
        round1.map((t) =>
          this.matchRepo.create({
            fixtureId: fixture.id,
            homeTeamId: t.homeTeamId!,
            awayTeamId: t.awayTeamId!,
            status: 'SCHEDULED',
          }),
        ),
      );
    }

    this.logger.log(
      `Knockout generated for competition ${competitionId}: ${saved.length} ties, ${totalRounds} rounds`,
    );
    return koStage;
  }
}
