import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { DeleteMatchEventCommand } from '../delete-match-event.command';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import {
  GOAL_EVENT_TYPES,
  MatchEventNotificationPublisher,
} from '@application/services/match-event-notification.publisher';

@CommandHandler(DeleteMatchEventCommand)
export class DeleteMatchEventHandler implements ICommandHandler<DeleteMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
    private readonly playerStatsDerivation: PlayerStatsDerivationService,
    private readonly goalNotifications: MatchEventNotificationPublisher,
  ) {}

  async execute(command: DeleteMatchEventCommand): Promise<boolean> {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Match event with id: ${command.id} not found`);
    const { matchId, eventType } = entity;
    await this.repo.remove(entity);
    // Re-deriva las stats del match tras eliminar el evento.
    await this.playerStatsDerivation.deriveForMatch(matchId).catch(() => undefined);
    if (GOAL_EVENT_TYPES.has(eventType)) {
      await this.goalNotifications.publishGoal(entity, 'cancelled').catch(() => undefined);
    }
    return true;
  }
}
