import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { DeleteMatchEventCommand } from '../delete-match-event.command';

@CommandHandler(DeleteMatchEventCommand)
export class DeleteMatchEventHandler implements ICommandHandler<DeleteMatchEventCommand> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
  ) {}

  async execute(command: DeleteMatchEventCommand): Promise<boolean> {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Match event with id: ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
