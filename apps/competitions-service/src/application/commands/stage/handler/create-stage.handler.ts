import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { CreateStageCommand } from '../create-stage.command';

@CommandHandler(CreateStageCommand)
export class CreateStageHandler implements ICommandHandler<CreateStageCommand> {
  constructor(
    @InjectRepository(StageOrmEntity)
    private readonly repo: Repository<StageOrmEntity>,
  ) {}

  async execute(command: CreateStageCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
