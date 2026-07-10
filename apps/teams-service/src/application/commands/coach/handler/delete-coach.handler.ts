import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach.orm-entity';
import { DeleteCoachCommand } from '../delete-coach.command';

@CommandHandler(DeleteCoachCommand)
export class DeleteCoachHandler implements ICommandHandler<DeleteCoachCommand> {
  constructor(
    @InjectRepository(CoachOrmEntity)
    private readonly repo: Repository<CoachOrmEntity>,
  ) {}

  async execute(command: DeleteCoachCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Coach ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
