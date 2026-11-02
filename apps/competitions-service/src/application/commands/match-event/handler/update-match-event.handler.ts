import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { UpdateMatchEventCommand } from '../update-match-event.command';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';

@CommandHandler(UpdateMatchEventCommand)
export class UpdateMatchEventHandler implements ICommandHandler<UpdateMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
    private readonly playerStatsDerivation: PlayerStatsDerivationService,
  ) {}

  async execute(command: UpdateMatchEventCommand) {
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Match event with id: ${input.id} not found`);
    }
    const saved = await this.repo.save(preload);
    // Re-deriva las stats del match tras corregir el evento.
    await this.playerStatsDerivation.deriveForMatch(saved.matchId).catch(() => undefined);
    return saved;
  }
}
