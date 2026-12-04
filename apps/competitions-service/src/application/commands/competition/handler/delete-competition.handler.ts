import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';
import { DeleteCompetitionCommand } from '../delete-competition.command';

@CommandHandler(DeleteCompetitionCommand)
export class DeleteCompetitionHandler implements ICommandHandler<DeleteCompetitionCommand> {
  constructor(
    @InjectRepository(CompetitionOrmEntity)
    private readonly repo: Repository<CompetitionOrmEntity>,
  ) {}

  async execute(command: DeleteCompetitionCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Competition with id: ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
