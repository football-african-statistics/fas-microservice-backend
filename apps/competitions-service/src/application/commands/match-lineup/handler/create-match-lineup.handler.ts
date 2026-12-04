import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { CreateMatchLineupCommand } from '../create-match-lineup.command';

@CommandHandler(CreateMatchLineupCommand)
export class CreateMatchLineupHandler implements ICommandHandler<CreateMatchLineupCommand> {
  constructor(
    @InjectRepository(MatchLineupOrmEntity)
    private readonly repo: Repository<MatchLineupOrmEntity>,
  ) {}

  async execute(command: CreateMatchLineupCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
