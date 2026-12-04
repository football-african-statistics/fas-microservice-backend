import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { UpdatePlayerCommand } from '../update-player.command';
import { assertShirtNumberAvailable, rethrowShirtNumberViolation } from '../shirt-number';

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
    // Se valida el estado resultante: cambiar de dorsal, de equipo, o ambos.
    await assertShirtNumberAvailable(this.repo, preload.teamId, preload.shirtNumber, preload.id);
    return this.repo
      .save(preload)
      .catch((err) => rethrowShirtNumberViolation(err, preload.shirtNumber));
  }
}
