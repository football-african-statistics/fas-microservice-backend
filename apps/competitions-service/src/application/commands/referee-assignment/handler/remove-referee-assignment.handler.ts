import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { MatchRefereeAssignmentOrmEntity } from '@infrastructure/persistence/postgres/entities/match-referee-assignment.orm-entity';
import { RemoveRefereeAssignmentCommand } from '../remove-referee-assignment.command';

/** Removes a single referee assignment (frees the role slot in the crew). */
@CommandHandler(RemoveRefereeAssignmentCommand)
export class RemoveRefereeAssignmentHandler implements ICommandHandler<RemoveRefereeAssignmentCommand> {
  constructor(
    @InjectRepository(MatchRefereeAssignmentOrmEntity)
    private readonly repo: Repository<MatchRefereeAssignmentOrmEntity>,
  ) {}

  async execute(command: RemoveRefereeAssignmentCommand): Promise<boolean> {
    const result = await this.repo.delete({ id: command.id });
    return (result.affected ?? 0) > 0;
  }
}
