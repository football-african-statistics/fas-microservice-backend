import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { SeasonOrmEntity } from '@infrastructure/persistence/postgres/entities/season.orm-entity';
import { UpdateSeasonCommand } from '../update-season.command';

@CommandHandler(UpdateSeasonCommand)
export class UpdateSeasonHandler implements ICommandHandler<UpdateSeasonCommand> {
  constructor(
    @InjectRepository(SeasonOrmEntity)
    private readonly repo: Repository<SeasonOrmEntity>,
  ) {}

  async execute(command: UpdateSeasonCommand) {
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Season with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
