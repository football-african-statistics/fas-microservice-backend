import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { SquadCallUpOrmEntity } from '@infrastructure/persistence/postgres/entities/squad-call-up.orm-entity';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';
import { CreateSquadCallUpCommand } from '../create-squad-call-up.command';

@CommandHandler(CreateSquadCallUpCommand)
export class CreateSquadCallUpHandler implements ICommandHandler<CreateSquadCallUpCommand> {
  constructor(
    @InjectRepository(SquadCallUpOrmEntity)
    private readonly repo: Repository<SquadCallUpOrmEntity>,
    @InjectRepository(TeamOrmEntity)
    private readonly teamRepo: Repository<TeamOrmEntity>,
  ) {}

  async execute(command: CreateSquadCallUpCommand) {
    const { input } = command;
    const team = await this.teamRepo.findOne({ where: { id: input.teamId } });
    if (!team) throw new NotFoundException(`Team ${input.teamId} not found`);
    if (!team.isNationalTeam) {
      throw new BadRequestException(`Team ${input.teamId} is not a national team`);
    }

    const entity = this.repo.create({ ...input, status: 'DRAFT' });
    return this.repo.save(entity);
  }
}
