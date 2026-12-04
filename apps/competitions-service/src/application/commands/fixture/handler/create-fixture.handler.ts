import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { CreateFixtureCommand } from '../create-fixture.command';

@CommandHandler(CreateFixtureCommand)
export class CreateFixtureHandler implements ICommandHandler<CreateFixtureCommand> {
  constructor(
    @InjectRepository(FixtureOrmEntity)
    private readonly repo: Repository<FixtureOrmEntity>,
  ) {}

  async execute(command: CreateFixtureCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
