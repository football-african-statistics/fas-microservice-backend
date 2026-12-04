import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';

import { RefereeEvaluationOrmEntity } from '@infrastructure/persistence/postgres/entities/referee-evaluation.orm-entity';
import { DeleteRefereeEvaluationCommand } from '../delete-referee-evaluation.command';

@CommandHandler(DeleteRefereeEvaluationCommand)
export class DeleteRefereeEvaluationHandler implements ICommandHandler<DeleteRefereeEvaluationCommand> {
  constructor(
    @InjectRepository(RefereeEvaluationOrmEntity)
    private readonly repo: Repository<RefereeEvaluationOrmEntity>,
  ) {}

  async execute(command: DeleteRefereeEvaluationCommand): Promise<boolean> {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Referee evaluation ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
