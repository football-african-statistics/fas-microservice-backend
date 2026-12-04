import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { DeleteMatchCommand } from '../delete-match.command';

@CommandHandler(DeleteMatchCommand)
export class DeleteMatchHandler implements ICommandHandler<DeleteMatchCommand> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly repo: Repository<MatchOrmEntity>,
  ) {}

  async execute(command: DeleteMatchCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Match with id: ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
