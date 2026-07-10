import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachAttributeScoreOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-attribute-score.orm-entity';
import { DeleteCoachAttributeScoreCommand } from '../delete-coach-attribute-score.command';

@CommandHandler(DeleteCoachAttributeScoreCommand)
export class DeleteCoachAttributeScoreHandler implements ICommandHandler<DeleteCoachAttributeScoreCommand> {
  constructor(
    @InjectRepository(CoachAttributeScoreOrmEntity)
    private readonly repo: Repository<CoachAttributeScoreOrmEntity>,
  ) {}

  async execute(command: DeleteCoachAttributeScoreCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`CoachAttributeScore ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
