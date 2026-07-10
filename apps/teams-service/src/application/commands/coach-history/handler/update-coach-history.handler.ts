import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachHistoryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-history.orm-entity';
import { UpdateCoachHistoryCommand } from '../update-coach-history.command';

@CommandHandler(UpdateCoachHistoryCommand)
export class UpdateCoachHistoryHandler implements ICommandHandler<UpdateCoachHistoryCommand> {
  constructor(
    @InjectRepository(CoachHistoryOrmEntity)
    private readonly repo: Repository<CoachHistoryOrmEntity>,
  ) {}

  async execute(command: UpdateCoachHistoryCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`CoachHistory ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    return this.repo.save(entity);
  }
}
