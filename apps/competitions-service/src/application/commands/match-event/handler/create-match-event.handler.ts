import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService, EVENTS, GoalScoredPayload } from '@fas/shared';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { CreateMatchEventCommand } from '../create-match-event.command';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';

@CommandHandler(CreateMatchEventCommand)
export class CreateMatchEventHandler implements ICommandHandler<CreateMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
    private readonly eventBus: EventBusService,
    private readonly playerStatsDerivation: PlayerStatsDerivationService,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(StageOrmEntity)
    private readonly stageRepo: Repository<StageOrmEntity>,
  ) {}

  async execute(command: CreateMatchEventCommand) {
    const entity = this.repo.create({ ...command.input });
    const saved = await this.repo.save(entity);

    // Materializa las stats individuales del match tras el nuevo evento, para
    // que meter un gol/tarjeta actualice al jugador al instante.
    await this.playerStatsDerivation.deriveForMatch(saved.matchId).catch(() => undefined);

    // Announce goals so other services can react (e.g. news-service auto-drafts
    // a scorer article). Fire-and-forget — a bus failure must not fail the write.
    if (saved.eventType === 'GOAL') {
      const match = await this.matchRepo.findOne({ where: { id: saved.matchId } });
      const fixture = match
        ? await this.fixtureRepo.findOne({ where: { id: match.fixtureId } })
        : null;
      const stage = fixture
        ? await this.stageRepo.findOne({
            where: { id: fixture.stageId },
            relations: ['competition'],
          })
        : null;
      // Ingestion-created events can be deleted and recreated when a sheet is
      // re-approved. Use a deterministic id derived from the source document so
      // the same goal does not produce a second in-app notification.
      const stableKey =
        saved.sourceEventKey ??
        command.input.sourceEventKey ??
        `${saved.matchId}:${saved.teamId}:${saved.playerId ?? 'unknown'}:${saved.minute}:${saved.addedTime ?? 0}`;
      const eventId = saved.sourceDocumentId
        ? `goal:${saved.sourceDocumentId}:${stableKey}`
        : `goal:${saved.id}`;
      const payload: GoalScoredPayload = {
        eventId,
        matchId: saved.matchId,
        teamId: saved.teamId,
        playerId: saved.playerId,
        secondaryPlayerId: saved.secondaryPlayerId,
        minute: saved.minute,
        addedTime: saved.addedTime,
        competitionId: stage?.competitionId,
        competitionName: stage?.competition?.name,
        stageId: fixture?.stageId,
      };
      await this.eventBus.publish(
        EVENTS.GOAL_SCORED,
        payload as unknown as Record<string, unknown>,
        'competitions-service',
      );
    }

    return saved;
  }
}
