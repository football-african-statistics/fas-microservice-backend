import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SeasonOrmEntity } from '@infrastructure/persistence/postgres/entities/season.orm-entity';
import { CreateSeasonCommand } from '../create-season.command';

@CommandHandler(CreateSeasonCommand)
export class CreateSeasonHandler implements ICommandHandler<CreateSeasonCommand> {
  constructor(
    @InjectRepository(SeasonOrmEntity)
    private readonly repo: Repository<SeasonOrmEntity>,
  ) {}

  async execute(command: CreateSeasonCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
