import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { GenerateLeagueScheduleCommand } from '../generate-league-schedule.command';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { LeagueScheduleService } from '@application/services/league-schedule.service';

export interface GeneratedScheduleResult {
  stageId: string;
  matchdays: number;
  matchesCreated: number;
}

/**
 * Generates a full home-and-away league calendar for a stage: one fixture per
 * matchday, and one SCHEDULED match per pairing. Idempotency guard: refuses to
 * run if the stage already has fixtures (so it never duplicates a calendar).
 */
@CommandHandler(GenerateLeagueScheduleCommand)
export class GenerateLeagueScheduleHandler implements ICommandHandler<GenerateLeagueScheduleCommand> {
  constructor(
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    private readonly scheduleService: LeagueScheduleService,
  ) {}

  async execute(command: GenerateLeagueScheduleCommand): Promise<GeneratedScheduleResult> {
    const { stageId, teamIds } = command.input;

    const stage = await this.stageRepo.findOne({ where: { id: stageId } });
    if (!stage) throw new NotFoundException(`Stage ${stageId} not found`);

    const existing = await this.fixtureRepo.count({ where: { stageId } });
    if (existing > 0) {
      throw new BadRequestException(
        `Stage ${stageId} already has ${existing} fixtures; delete them before regenerating`,
      );
    }

    const scheduled = this.scheduleService.generateHomeAndAway(teamIds);
    if (scheduled.length === 0) {
      throw new BadRequestException('Need at least 2 distinct teams to generate a schedule');
    }

    // Group matches by matchday and create one fixture per matchday.
    const byMatchday = new Map<number, typeof scheduled>();
    for (const m of scheduled) {
      const list = byMatchday.get(m.matchdayNumber) ?? [];
      list.push(m);
      byMatchday.set(m.matchdayNumber, list);
    }

    let matchesCreated = 0;
    const matchdays = [...byMatchday.keys()].sort((a, b) => a - b);

    for (const day of matchdays) {
      const fixture = await this.fixtureRepo.save(
        this.fixtureRepo.create({
          stageId,
          matchdayNumber: day,
          label: `Matchday ${day}`,
        }),
      );

      const rows = byMatchday.get(day)!.map((m) =>
        this.matchRepo.create({
          fixtureId: fixture.id,
          homeTeamId: m.homeTeamId,
          awayTeamId: m.awayTeamId,
          status: 'SCHEDULED',
        }),
      );
      await this.matchRepo.save(rows);
      matchesCreated += rows.length;
    }

    return { stageId, matchdays: matchdays.length, matchesCreated };
  }
}
