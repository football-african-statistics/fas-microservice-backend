import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TeamMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/team-match-statistic.orm-entity';
import { UpsertTeamMatchStatisticCommand } from '../upsert-team-match-statistic.command';

/**
 * Creates or updates the collective statistics for a team in a match.
 * Enforced by the unique (matchId, teamId) constraint: a club cannot have two
 * stat rows for the same match, so a second submission updates the existing row.
 */
@CommandHandler(UpsertTeamMatchStatisticCommand)
export class UpsertTeamMatchStatisticHandler implements ICommandHandler<UpsertTeamMatchStatisticCommand> {
  constructor(
    @InjectRepository(TeamMatchStatisticOrmEntity)
    private readonly repo: Repository<TeamMatchStatisticOrmEntity>,
  ) {}

  async execute(command: UpsertTeamMatchStatisticCommand) {
    const { input } = command;

    const existing = await this.repo.findOne({
      where: { matchId: input.matchId, teamId: input.teamId },
    });

    const entity = existing ? this.repo.merge(existing, input) : this.repo.create({ ...input });

    return this.repo.save(entity);
  }
}
