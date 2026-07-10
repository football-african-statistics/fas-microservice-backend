import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachHistoryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-history.orm-entity';
import { DeleteCoachHistoryCommand } from '../delete-coach-history.command';

@CommandHandler(DeleteCoachHistoryCommand)
export class DeleteCoachHistoryHandler implements ICommandHandler<DeleteCoachHistoryCommand> {
  constructor(
    @InjectRepository(CoachHistoryOrmEntity)
    private readonly repo: Repository<CoachHistoryOrmEntity>,
  ) {}

  async execute(command: DeleteCoachHistoryCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`CoachHistory ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
