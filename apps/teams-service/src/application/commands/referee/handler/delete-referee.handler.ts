import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { RefereeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/referee.orm-entity';
import { DeleteRefereeCommand } from '../delete-referee.command';

@CommandHandler(DeleteRefereeCommand)
export class DeleteRefereeHandler implements ICommandHandler<DeleteRefereeCommand> {
  constructor(
    @InjectRepository(RefereeOrmEntity)
    private readonly repo: Repository<RefereeOrmEntity>,
  ) {}

  async execute(command: DeleteRefereeCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Referee ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
