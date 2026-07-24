import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CoachOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach.orm-entity';
import { CreateCoachCommand } from '../create-coach.command';

@CommandHandler(CreateCoachCommand)
export class CreateCoachHandler implements ICommandHandler<CreateCoachCommand> {
  constructor(
    @InjectRepository(CoachOrmEntity)
    private readonly repo: Repository<CoachOrmEntity>,
  ) {}

  async execute(command: CreateCoachCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
