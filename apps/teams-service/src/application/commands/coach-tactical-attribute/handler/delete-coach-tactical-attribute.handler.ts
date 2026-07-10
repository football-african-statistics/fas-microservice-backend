import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachTacticalAttributeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-tactical-attribute.orm-entity';
import { DeleteCoachTacticalAttributeCommand } from '../delete-coach-tactical-attribute.command';

@CommandHandler(DeleteCoachTacticalAttributeCommand)
export class DeleteCoachTacticalAttributeHandler implements ICommandHandler<DeleteCoachTacticalAttributeCommand> {
  constructor(
    @InjectRepository(CoachTacticalAttributeOrmEntity)
    private readonly repo: Repository<CoachTacticalAttributeOrmEntity>,
  ) {}

  async execute(command: DeleteCoachTacticalAttributeCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`CoachTacticalAttribute ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
