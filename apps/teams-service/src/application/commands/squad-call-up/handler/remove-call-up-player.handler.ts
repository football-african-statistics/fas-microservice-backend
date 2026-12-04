import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { SquadCallUpPlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up-player.orm-entity';
import { SquadCallUpOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up.orm-entity';
import { RemoveCallUpPlayerCommand } from '../remove-call-up-player.command';

@CommandHandler(RemoveCallUpPlayerCommand)
export class RemoveCallUpPlayerHandler implements ICommandHandler<RemoveCallUpPlayerCommand> {
  constructor(
    @InjectRepository(SquadCallUpPlayerOrmEntity)
    private readonly playerRepo: Repository<SquadCallUpPlayerOrmEntity>,
    @InjectRepository(SquadCallUpOrmEntity)
    private readonly callUpRepo: Repository<SquadCallUpOrmEntity>,
  ) {}

  async execute(command: RemoveCallUpPlayerCommand): Promise<boolean> {
    const entity = await this.playerRepo.findOne({ where: { id: command.callUpPlayerId } });
    if (!entity) throw new NotFoundException(`Call-up player ${command.callUpPlayerId} not found`);

    const callUp = await this.callUpRepo.findOne({ where: { id: entity.callUpId } });
    if (callUp?.status === 'PUBLISHED') {
      throw new BadRequestException('Cannot modify a published call-up');
    }

    await this.playerRepo.remove(entity);
    return true;
  }
}
