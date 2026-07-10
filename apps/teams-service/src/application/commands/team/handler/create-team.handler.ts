import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TeamOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/team.orm-entity';
import { CreateTeamCommand } from '../create-team.command';

@CommandHandler(CreateTeamCommand)
export class CreateTeamHandler implements ICommandHandler<CreateTeamCommand> {
  constructor(
    @InjectRepository(TeamOrmEntity)
    private readonly repo: Repository<TeamOrmEntity>,
  ) {}

  async execute(command: CreateTeamCommand) {
    const entity = this.repo.create({
      name: command.name,
      federationId: command.federationId,
      logoUrl: command.logoUrl,
      isNationalTeam: command.isNationalTeam,
      teamGender: command.teamGender,
    });
    return this.repo.save(entity);
  }
}
