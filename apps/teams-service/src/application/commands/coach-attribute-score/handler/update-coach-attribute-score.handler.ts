import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachAttributeScoreOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-attribute-score.orm-entity';
import { UpdateCoachAttributeScoreCommand } from '../update-coach-attribute-score.command';

@CommandHandler(UpdateCoachAttributeScoreCommand)
export class UpdateCoachAttributeScoreHandler implements ICommandHandler<UpdateCoachAttributeScoreCommand> {
  constructor(
    @InjectRepository(CoachAttributeScoreOrmEntity)
    private readonly repo: Repository<CoachAttributeScoreOrmEntity>,
  ) {}

  async execute(command: UpdateCoachAttributeScoreCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`CoachAttributeScore ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    return this.repo.save(entity);
  }
}
