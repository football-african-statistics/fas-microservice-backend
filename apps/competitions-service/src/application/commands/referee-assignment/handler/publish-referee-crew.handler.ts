import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { MatchRefereeAssignmentOrmEntity } from '@infrastructure/persistence/postgres/entities/match-referee-assignment.orm-entity';
import { PublishRefereeCrewCommand } from '../publish-referee-crew.command';

/**
 * Discloses a match's referee crew: flips every RESTRICTED assignment for the
 * match to PUBLISHED. Meant to be triggered hours before kick-off. Returns the
 * number of assignments published.
 */
@CommandHandler(PublishRefereeCrewCommand)
export class PublishRefereeCrewHandler implements ICommandHandler<PublishRefereeCrewCommand> {
  constructor(
    @InjectRepository(MatchRefereeAssignmentOrmEntity)
    private readonly repo: Repository<MatchRefereeAssignmentOrmEntity>,
  ) {}

  async execute(command: PublishRefereeCrewCommand): Promise<number> {
    const result = await this.repo.update(
      { matchId: command.matchId, status: 'RESTRICTED' },
      { status: 'PUBLISHED' },
    );
    return result.affected ?? 0;
  }
}
