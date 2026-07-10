import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CoachAttributeScoreOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-attribute-score.orm-entity';
import { CreateCoachAttributeScoreCommand } from '../create-coach-attribute-score.command';

@CommandHandler(CreateCoachAttributeScoreCommand)
export class CreateCoachAttributeScoreHandler implements ICommandHandler<CreateCoachAttributeScoreCommand> {
  constructor(
    @InjectRepository(CoachAttributeScoreOrmEntity)
    private readonly repo: Repository<CoachAttributeScoreOrmEntity>,
  ) {}

  async execute(command: CreateCoachAttributeScoreCommand) {
    const entity = this.repo.create({
      coachId: command.coachId,
      attributeId: command.attributeId,
      scoreValue: command.scoreValue,
      evaluationDate: command.evaluationDate,
    });
    return this.repo.save(entity);
  }
}
