import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { UpdateFixtureCommand } from '../update-fixture.command';

@CommandHandler(UpdateFixtureCommand)
export class UpdateFixtureHandler implements ICommandHandler<UpdateFixtureCommand> {
  constructor(
    @InjectRepository(FixtureOrmEntity)
    private readonly repo: Repository<FixtureOrmEntity>,
  ) {}

  async execute(command: UpdateFixtureCommand) {
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Fixture with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
