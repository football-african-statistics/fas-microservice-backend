import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { UpdateMatchLineupCommand } from '../update-match-lineup.command';

@CommandHandler(UpdateMatchLineupCommand)
export class UpdateMatchLineupHandler implements ICommandHandler<UpdateMatchLineupCommand> {
  constructor(
    @InjectRepository(MatchLineupOrmEntity)
    private readonly repo: Repository<MatchLineupOrmEntity>,
  ) {}

  async execute(command: UpdateMatchLineupCommand) {
    const preload = await this.repo.preload({ ...command.input });
    if (!preload) {
      throw new NotFoundException(`Match lineup ${command.input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
