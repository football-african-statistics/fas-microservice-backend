import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CoachHistoryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-history.orm-entity';
import { CreateCoachHistoryCommand } from '../create-coach-history.command';

@CommandHandler(CreateCoachHistoryCommand)
export class CreateCoachHistoryHandler implements ICommandHandler<CreateCoachHistoryCommand> {
  constructor(
    @InjectRepository(CoachHistoryOrmEntity)
    private readonly repo: Repository<CoachHistoryOrmEntity>,
  ) {}

  async execute(command: CreateCoachHistoryCommand) {
    const entity = this.repo.create({
      coachId: command.coachId,
      teamName: command.teamName,
      countryCode: command.countryCode,
      role: command.role,
      startYear: command.startYear,
      endYear: command.endYear,
      achievementBadge: command.achievementBadge,
    });
    return this.repo.save(entity);
  }
}
