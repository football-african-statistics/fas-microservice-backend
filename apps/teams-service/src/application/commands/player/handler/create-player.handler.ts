import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlayerOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/player.orm-entity';
import { CreatePlayerCommand } from '../create-player.command';

@CommandHandler(CreatePlayerCommand)
export class CreatePlayerHandler implements ICommandHandler<CreatePlayerCommand> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly repo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(command: CreatePlayerCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
