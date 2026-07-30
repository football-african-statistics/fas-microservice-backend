import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { SeasonOrmEntity } from '@infrastructure/persistence/postgres/entities/season.orm-entity';
import { DeleteSeasonCommand } from '../delete-season.command';

@CommandHandler(DeleteSeasonCommand)
export class DeleteSeasonHandler implements ICommandHandler<DeleteSeasonCommand> {
  constructor(
    @InjectRepository(SeasonOrmEntity)
    private readonly repo: Repository<SeasonOrmEntity>,
  ) {}

  async execute(command: DeleteSeasonCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Season with id: ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
