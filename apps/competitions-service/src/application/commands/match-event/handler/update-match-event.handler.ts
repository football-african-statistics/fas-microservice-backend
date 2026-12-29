import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { UpdateMatchEventCommand } from '../update-match-event.command';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import {
  GOAL_EVENT_TYPES,
  MatchEventNotificationPublisher,
} from '@application/services/match-event-notification.publisher';

@CommandHandler(UpdateMatchEventCommand)
export class UpdateMatchEventHandler implements ICommandHandler<UpdateMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
    private readonly playerStatsDerivation: PlayerStatsDerivationService,
    private readonly goalNotifications: MatchEventNotificationPublisher,
  ) {}

  async execute(command: UpdateMatchEventCommand) {
    const { input } = command;
    const existing = await this.repo.findOne({ where: { id: input.id } });
    if (!existing) {
      throw new NotFoundException(`Match event with id: ${input.id} not found`);
    }
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Match event with id: ${input.id} not found`);
    }
    const saved = await this.repo.save(preload);

    // Re-derive player stats after correcting the event.
    await this.playerStatsDerivation.deriveForMatch(saved.matchId).catch(() => undefined);

    const wasGoal = GOAL_EVENT_TYPES.has(existing.eventType);
    const isGoal = GOAL_EVENT_TYPES.has(saved.eventType);
    const moved = existing.matchId !== saved.matchId;

    if (wasGoal && moved) {
      // The old match's followers must see the goal disappear; the new match's
      // followers may receive it if it is still a goal.
      await this.goalNotifications.publishGoal(existing, 'cancelled').catch(() => undefined);
      if (isGoal) {
        await this.goalNotifications.publishGoal(saved, 'created').catch(() => undefined);
      }
      return saved;
    }

    if (!wasGoal && isGoal) {
      await this.goalNotifications.publishGoal(saved, 'created').catch(() => undefined);
    } else if (wasGoal && isGoal) {
      await this.goalNotifications.publishGoal(saved, 'corrected').catch(() => undefined);
    } else if (wasGoal && !isGoal) {
      // The event stopped being a goal: update the original notification.
      await this.goalNotifications
        .publishGoal({ ...saved, eventType: 'GOAL' }, 'cancelled')
        .catch(() => undefined);
    }
    return saved;
  }
}
