import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { SquadCallUpOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up.orm-entity';
import { SquadCallUpPlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up-player.orm-entity';
import { PublishSquadCallUpCommand } from '../publish-squad-call-up.command';

@CommandHandler(PublishSquadCallUpCommand)
export class PublishSquadCallUpHandler implements ICommandHandler<PublishSquadCallUpCommand> {
  constructor(
    @InjectRepository(SquadCallUpOrmEntity)
    private readonly repo: Repository<SquadCallUpOrmEntity>,
    @InjectRepository(SquadCallUpPlayerOrmEntity)
    private readonly playerRepo: Repository<SquadCallUpPlayerOrmEntity>,
  ) {}

  async execute(command: PublishSquadCallUpCommand) {
    const callUp = await this.repo.findOne({ where: { id: command.id } });
    if (!callUp) throw new NotFoundException(`Call-up ${command.id} not found`);
    if (callUp.status === 'PUBLISHED') {
      throw new BadRequestException('Call-up is already published');
    }

    const playerCount = await this.playerRepo.count({ where: { callUpId: command.id } });
    if (playerCount === 0) {
      throw new BadRequestException('Cannot publish an empty call-up');
    }

    callUp.status = 'PUBLISHED';
    callUp.publishedAt = new Date();
    return this.repo.save(callUp);
  }
}
