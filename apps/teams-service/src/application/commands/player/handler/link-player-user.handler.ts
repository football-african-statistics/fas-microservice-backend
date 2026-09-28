import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { LinkPlayerUserCommand } from '../link-player-user.command';

@CommandHandler(LinkPlayerUserCommand)
export class LinkPlayerUserHandler implements ICommandHandler<LinkPlayerUserCommand> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly repo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(command: LinkPlayerUserCommand) {
    const player = await this.repo.findOne({ where: { id: command.playerId } });
    if (!player) {
      throw new NotFoundException(`Player with id: ${command.playerId} not found`);
    }
    player.userId = command.userId ?? undefined;
    return this.repo.save(player);
  }
}
