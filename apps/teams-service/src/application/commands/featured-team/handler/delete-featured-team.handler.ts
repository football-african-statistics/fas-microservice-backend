import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { FeaturedTeamOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/featured-team.orm-entity';
import { DeleteFeaturedTeamCommand } from '../delete-featured-team.command';

@CommandHandler(DeleteFeaturedTeamCommand)
export class DeleteFeaturedTeamHandler implements ICommandHandler<DeleteFeaturedTeamCommand> {
  constructor(
    @InjectRepository(FeaturedTeamOrmEntity)
    private readonly repo: Repository<FeaturedTeamOrmEntity>,
  ) {}

  async execute(command: DeleteFeaturedTeamCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`FeaturedTeam ${command.id} not found`);
    await this.repo.remove(entity);
    return true;
  }
}
