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
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`CoachTacticalAttribute with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
