import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventBusService, EVENTS, GoalScoredPayload } from '@fas/shared';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { CreateMatchEventCommand } from '../create-match-event.command';

@CommandHandler(CreateMatchEventCommand)
export class CreateMatchEventHandler implements ICommandHandler<CreateMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
    private readonly eventBus: EventBusService,
  ) {}

  async execute(command: CreateMatchEventCommand) {
    const entity = this.repo.create({ ...command.input });
    const saved = await this.repo.save(entity);

    // Announce goals so other services can react (e.g. news-service auto-drafts
    // a scorer article). Fire-and-forget — a bus failure must not fail the write.
    if (saved.eventType === 'GOAL') {
      const payload: GoalScoredPayload = {
        matchId: saved.matchId,
        teamId: saved.teamId,
        playerId: saved.playerId,
        secondaryPlayerId: saved.secondaryPlayerId,
        minute: saved.minute,
        addedTime: saved.addedTime,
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
