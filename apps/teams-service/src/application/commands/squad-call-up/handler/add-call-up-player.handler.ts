import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { SquadCallUpOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up.orm-entity';
import { SquadCallUpPlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up-player.orm-entity';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { AddCallUpPlayerCommand } from '../add-call-up-player.command';

@CommandHandler(AddCallUpPlayerCommand)
export class AddCallUpPlayerHandler implements ICommandHandler<AddCallUpPlayerCommand> {
  constructor(
    @InjectRepository(SquadCallUpOrmEntity)
    private readonly callUpRepo: Repository<SquadCallUpOrmEntity>,
    @InjectRepository(SquadCallUpPlayerOrmEntity)
    private readonly playerRepo: Repository<SquadCallUpPlayerOrmEntity>,
    @InjectRepository(PlayerOrmEntity)
    private readonly playersRepo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(command: AddCallUpPlayerCommand) {
    const { input } = command;
    const callUp = await this.callUpRepo.findOne({ where: { id: input.callUpId } });
    if (!callUp) throw new NotFoundException(`Call-up ${input.callUpId} not found`);
    if (callUp.status === 'PUBLISHED') {
      throw new BadRequestException('Cannot modify a published call-up');
    }

    const player = await this.playersRepo.findOne({ where: { id: input.playerId } });
    if (!player) throw new NotFoundException(`Player ${input.playerId} not found`);

    const existing = await this.playerRepo.findOne({
      where: { callUpId: input.callUpId, playerId: input.playerId },
    });
    if (existing) {
      throw new ConflictException('Player already in this call-up');
    }

    const entity = this.playerRepo.create({ ...input });
    return this.playerRepo.save(entity);
  }
}
