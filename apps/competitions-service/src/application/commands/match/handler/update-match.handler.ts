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
import { MatchEventNotificationPublisher } from '@application/services/match-event-notification.publisher';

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
    private readonly goalNotifications: MatchEventNotificationPublisher,
  ) {}

  async execute(command: UpdateMatchCommand) {
    const { input } = command;
    const previous = await this.repo.findOne({ where: { id: input.id } });
    if (!previous) {
      throw new NotFoundException(`Match with id: ${input.id} not found`);
    }

    const preload = await this.repo.preload({ ...input });
    const saved = await this.repo.save(preload!);

    const becameFinished = input.status === 'FINISHED' && previous.status !== 'FINISHED';
    // A correction (FINISHED -> LIVE/SCHEDULED) or a score edit on an already
    // finished match must rebuild the read model too; otherwise clients keep
    // seeing a result that no longer exists.
    const affectsFinishedResult =
      (previous.status === 'FINISHED' || saved.status === 'FINISHED') &&
      (previous.status !== saved.status ||
        previous.homeScore !== saved.homeScore ||
        previous.awayScore !== saved.awayScore ||
        previous.fixtureId !== saved.fixtureId);

    if (becameFinished || affectsFinishedResult) {
      const fixture = await this.fixtureRepo.findOne({ where: { id: saved.fixtureId } });
      let competitionId: string | undefined;
      let competitionName: string | undefined;
      if (fixture) {
        await this.standingsService.recalculate(fixture.stageId);

        // If the match moved to another stage, the old stage must also lose
        // the stale result.
        if (previous.fixtureId && previous.fixtureId !== saved.fixtureId) {
          const previousFixture = await this.fixtureRepo.findOne({
            where: { id: previous.fixtureId },
          });
          if (previousFixture) {
            await this.standingsService.recalculate(previousFixture.stageId);
          }
        }

        if (becameFinished) {
          // Hybrid auto-transition: if this was a GROUP-stage match and the
          // whole group stage is now complete, generate the knockout bracket.
          const stage = await this.stageRepo.findOne({
            where: { id: fixture.stageId },
            relations: ['competition'],
          });
          if (stage) {
            competitionId = stage.competitionId;
            competitionName = stage.competition?.name;
            if (stage.stageType === 'GROUP') {
              if (await this.hybrid.isGroupStageComplete(stage.competitionId)) {
                await this.hybrid.generateKnockout(stage.competitionId);
              }
            }
          }
        }
      }
      if (becameFinished) {
        await this.bracketAdvancement.onMatchFinished(saved);

        // Announce the result so other services can react (e.g. news-service
        // auto-drafts a result article). Fire-and-forget: a bus failure must
        // not fail the match update.
        const payload: MatchFinishedPayload = {
          matchId: saved.id,
          stageId: fixture?.stageId ?? '',
          competitionId,
          competitionName,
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
      } else if (
        previous.status === 'FINISHED' &&
        saved.status === 'FINISHED' &&
        (previous.homeScore !== saved.homeScore || previous.awayScore !== saved.awayScore)
      ) {
        await this.goalNotifications.publishResult(saved, 'corrected').catch(() => undefined);
      } else if (previous.status === 'FINISHED' && saved.status !== 'FINISHED') {
        await this.goalNotifications.publishResult(saved, 'cancelled').catch(() => undefined);
      }
    }

    return saved;
  }
}
