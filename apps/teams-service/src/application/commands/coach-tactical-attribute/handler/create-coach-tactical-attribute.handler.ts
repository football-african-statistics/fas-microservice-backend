import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CoachTacticalAttributeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-tactical-attribute.orm-entity';
import { CreateCoachTacticalAttributeCommand } from '../create-coach-tactical-attribute.command';

@CommandHandler(CreateCoachTacticalAttributeCommand)
export class CreateCoachTacticalAttributeHandler implements ICommandHandler<CreateCoachTacticalAttributeCommand> {
  constructor(
    @InjectRepository(CoachTacticalAttributeOrmEntity)
    private readonly repo: Repository<CoachTacticalAttributeOrmEntity>,
  ) {}

  async execute(command: CreateCoachTacticalAttributeCommand) {
    const entity = this.repo.create({
      code: command.code,
      displayName: command.displayName,
      description: command.description,
    });
    return this.repo.save(entity);
  }
}
