import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { DeleteMatchLineupCommand } from '../delete-match-lineup.command';

@CommandHandler(DeleteMatchLineupCommand)
export class DeleteMatchLineupHandler implements ICommandHandler<DeleteMatchLineupCommand> {
  constructor(
    @InjectRepository(MatchLineupOrmEntity)
    private readonly repo: Repository<MatchLineupOrmEntity>,
  ) {}

  async execute(command: DeleteMatchLineupCommand): Promise<boolean> {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Match lineup ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
