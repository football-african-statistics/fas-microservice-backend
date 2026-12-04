import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { DeleteStageCommand } from '../delete-stage.command';

@CommandHandler(DeleteStageCommand)
export class DeleteStageHandler implements ICommandHandler<DeleteStageCommand> {
  constructor(
    @InjectRepository(StageOrmEntity)
    private readonly repo: Repository<StageOrmEntity>,
  ) {}

  async execute(command: DeleteStageCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Stage with id: ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
