import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';
import { LinkTeamUserCommand } from '../link-team-user.command';

@CommandHandler(LinkTeamUserCommand)
export class LinkTeamUserHandler implements ICommandHandler<LinkTeamUserCommand> {
  constructor(
    @InjectRepository(TeamOrmEntity)
    private readonly repo: Repository<TeamOrmEntity>,
  ) {}

  async execute(command: LinkTeamUserCommand) {
    const team = await this.repo.findOne({ where: { id: command.teamId } });
    if (!team) {
      throw new NotFoundException(`Team with id: ${command.teamId} not found`);
    }
    team.userId = command.userId ?? undefined;
    return this.repo.save(team);
  }
}
