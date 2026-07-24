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
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Team with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
