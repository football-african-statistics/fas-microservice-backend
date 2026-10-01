import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { UpdateMatchCommand } from '../update-match.command';
import { EventBusService, EVENTS, MatchFinishedPayload } from '@fas/shared';
import { StandingsService } from '@application/services/standings.service';
import { BracketAdvancementService } from '@application/services/bracket-advancement.service';
import { HybridService } from '@application/services/hybrid.service';

@CommandHandler(UpdateMatchCommand)
export class UpdateMatchHandler implements ICommandHandler<UpdateMatchCommand> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly repo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
    private readonly standingsService: StandingsService,
    private readonly bracketAdvancement: BracketAdvancementService,
    private readonly hybrid: HybridService,
    private readonly eventBus: EventBusService,
  ) {}

  async execute(command: UpdateMatchCommand) {
    const { input } = command;
    const previous = await this.repo.findOne({ where: { id: input.id } });
    if (!previous) {
      throw new NotFoundException(`Match with id: ${input.id} not found`);
    }

    const preload = await this.repo.preload({ ...input });
    const saved = await this.repo.save(preload!);

    // On finish: recalc league standings AND advance the cup bracket if this
    // match belongs to a knockout tie. Each is a no-op for the other format.
    if (input.status === 'FINISHED' && previous.status !== 'FINISHED') {
      const fixture = await this.fixtureRepo.findOne({ where: { id: saved.fixtureId } });
      let competitionId: string | undefined;
      if (fixture) {
        await this.standingsService.recalculate(fixture.stageId);

        // Hybrid auto-transition: if this was a GROUP-stage match and the whole
        // group stage is now complete, generate the knockout bracket from the
        // qualifiers. generateKnockout is idempotent, so a late/duplicate
        // FINISHED update won't regenerate an existing bracket.
        const stage = await this.stageRepo.findOne({ where: { id: fixture.stageId } });
        if (stage) {
          competitionId = stage.competitionId;
          if (stage.stageType === 'GROUP') {
            if (await this.hybrid.isGroupStageComplete(stage.competitionId)) {
              await this.hybrid.generateKnockout(stage.competitionId);
            }
          }
        }
      }
      await this.bracketAdvancement.onMatchFinished(saved);

      // Announce the result so other services can react (e.g. news-service
      // auto-drafts a result article). Fire-and-forget: a bus failure must not
      // fail the match update.
      const payload: MatchFinishedPayload = {
        matchId: saved.id,
        stageId: fixture?.stageId ?? '',
        competitionId,
        homeTeamId: saved.homeTeamId,
        awayTeamId: saved.awayTeamId,
        homeScore: saved.homeScore ?? 0,
        awayScore: saved.awayScore ?? 0,
      };
      await this.eventBus.publish(
        EVENTS.MATCH_FINISHED,
        payload as unknown as Record<string, unknown>,
        'competitions-service',
      );
    }

    return saved;
  }
}
