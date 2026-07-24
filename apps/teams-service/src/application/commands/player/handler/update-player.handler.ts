import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { PlayerOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/player.orm-entity';
import { UpdatePlayerCommand } from '../update-player.command';

@CommandHandler(UpdatePlayerCommand)
export class UpdatePlayerHandler implements ICommandHandler<UpdatePlayerCommand> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly repo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(command: UpdatePlayerCommand) {
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Player with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
