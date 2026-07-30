import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { DeleteFixtureCommand } from '../delete-fixture.command';

@CommandHandler(DeleteFixtureCommand)
export class DeleteFixtureHandler implements ICommandHandler<DeleteFixtureCommand> {
  constructor(
    @InjectRepository(FixtureOrmEntity)
    private readonly repo: Repository<FixtureOrmEntity>,
  ) {}

  async execute(command: DeleteFixtureCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Fixture with id: ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
