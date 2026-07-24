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
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`CoachAttributeScore with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
