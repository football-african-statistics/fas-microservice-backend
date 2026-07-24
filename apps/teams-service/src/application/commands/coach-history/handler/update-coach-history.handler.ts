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
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`CoachHistory with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
