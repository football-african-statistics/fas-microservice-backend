import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';
import { CreateCompetitionCommand } from '../create-competition.command';

@CommandHandler(CreateCompetitionCommand)
export class CreateCompetitionHandler implements ICommandHandler<CreateCompetitionCommand> {
  constructor(
    @InjectRepository(CompetitionOrmEntity)
    private readonly repo: Repository<CompetitionOrmEntity>,
  ) {}

  async execute(command: CreateCompetitionCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
