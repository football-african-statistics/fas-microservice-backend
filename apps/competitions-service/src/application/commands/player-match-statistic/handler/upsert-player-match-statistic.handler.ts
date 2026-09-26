import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';
import { UpsertPlayerMatchStatisticCommand } from '../upsert-player-match-statistic.command';

/**
 * Creates or updates the individual statistics for a player in a match.
 * Enforced by the unique (matchId, playerId) constraint: a player cannot have
 * two stat rows for the same match, so a second submission updates the row.
 */
@CommandHandler(UpsertPlayerMatchStatisticCommand)
export class UpsertPlayerMatchStatisticHandler implements ICommandHandler<UpsertPlayerMatchStatisticCommand> {
  constructor(
    @InjectRepository(PlayerMatchStatisticOrmEntity)
    private readonly repo: Repository<PlayerMatchStatisticOrmEntity>,
  ) {}

  async execute(command: UpsertPlayerMatchStatisticCommand) {
    const { input } = command;

    const existing = await this.repo.findOne({
      where: { matchId: input.matchId, playerId: input.playerId },
    });

    const entity = existing ? this.repo.merge(existing, input) : this.repo.create({ ...input });

    const saved = await this.repo.save(entity);
    // numeric columns come back as strings from pg; normalise for GraphQL Float.
    return { ...saved, distanceCoveredKm: Number(saved.distanceCoveredKm) };
  }
}
