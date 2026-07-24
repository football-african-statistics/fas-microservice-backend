import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CoachHistoryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-history.orm-entity';
import { CreateCoachHistoryCommand } from '../create-coach-history.command';

@CommandHandler(CreateCoachHistoryCommand)
export class CreateCoachHistoryHandler implements ICommandHandler<CreateCoachHistoryCommand> {
  constructor(
    @InjectRepository(CoachHistoryOrmEntity)
    private readonly repo: Repository<CoachHistoryOrmEntity>,
  ) {}

  async execute(command: CreateCoachHistoryCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
