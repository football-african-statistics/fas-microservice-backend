import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { UpdateMatchEventCommand } from '../update-match-event.command';

@CommandHandler(UpdateMatchEventCommand)
export class UpdateMatchEventHandler implements ICommandHandler<UpdateMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
  ) {}

  async execute(command: UpdateMatchEventCommand) {
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Match event with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
