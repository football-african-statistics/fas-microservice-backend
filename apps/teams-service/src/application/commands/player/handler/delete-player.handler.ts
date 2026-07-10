import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { PlayerOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/player.orm-entity';
import { DeletePlayerCommand } from '../delete-player.command';

@CommandHandler(DeletePlayerCommand)
export class DeletePlayerHandler implements ICommandHandler<DeletePlayerCommand> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly repo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(command: DeletePlayerCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Player ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
