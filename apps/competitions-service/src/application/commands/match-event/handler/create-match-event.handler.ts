import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { CreateMatchEventCommand } from '../create-match-event.command';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import {
  GOAL_EVENT_TYPES,
  MatchEventNotificationPublisher,
} from '@application/services/match-event-notification.publisher';

@CommandHandler(CreateMatchEventCommand)
export class CreateMatchEventHandler implements ICommandHandler<CreateMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
    private readonly playerStatsDerivation: PlayerStatsDerivationService,
    private readonly goalNotifications: MatchEventNotificationPublisher,
  ) {}

  async execute(command: CreateMatchEventCommand) {
    const entity = this.repo.create({ ...command.input });
    const saved = await this.repo.save(entity);

    // Materializa las stats individuales del match tras el nuevo evento, para
    // que meter un gol/tarjeta actualice al jugador al instante.
    await this.playerStatsDerivation.deriveForMatch(saved.matchId).catch(() => undefined);

    // Announce goals so other services can react (news draft, in-app
    // notifications). A bus failure must not fail the write.
    if (GOAL_EVENT_TYPES.has(saved.eventType)) {
      await this.goalNotifications.publishGoal(saved, 'created').catch(() => undefined);
    }
    return saved;
  }
}
