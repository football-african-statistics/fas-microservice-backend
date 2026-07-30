import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { CreateMatchEventCommand } from '../create-match-event.command';

@CommandHandler(CreateMatchEventCommand)
export class CreateMatchEventHandler implements ICommandHandler<CreateMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
  ) {}

  async execute(command: CreateMatchEventCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
