import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachTacticalAttributeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-tactical-attribute.orm-entity';
import { UpdateCoachTacticalAttributeCommand } from '../update-coach-tactical-attribute.command';

@CommandHandler(UpdateCoachTacticalAttributeCommand)
export class UpdateCoachTacticalAttributeHandler implements ICommandHandler<UpdateCoachTacticalAttributeCommand> {
  constructor(
    @InjectRepository(CoachTacticalAttributeOrmEntity)
    private readonly repo: Repository<CoachTacticalAttributeOrmEntity>,
  ) {}

  async execute(command: UpdateCoachTacticalAttributeCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`CoachTacticalAttribute ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    return this.repo.save(entity);
  }
}
