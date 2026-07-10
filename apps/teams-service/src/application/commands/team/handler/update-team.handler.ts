import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { TeamOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/team.orm-entity';
import { UpdateTeamCommand } from '../update-team.command';

@CommandHandler(UpdateTeamCommand)
export class UpdateTeamHandler implements ICommandHandler<UpdateTeamCommand> {
  constructor(
    @InjectRepository(TeamOrmEntity)
    private readonly repo: Repository<TeamOrmEntity>,
  ) {}

  async execute(command: UpdateTeamCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`Team ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    return this.repo.save(entity);
  }
}
