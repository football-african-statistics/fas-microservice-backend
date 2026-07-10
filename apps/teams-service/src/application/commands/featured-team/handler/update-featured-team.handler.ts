import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { FeaturedTeamOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/featured-team.orm-entity';
import { UpdateFeaturedTeamCommand } from '../update-featured-team.command';

@CommandHandler(UpdateFeaturedTeamCommand)
export class UpdateFeaturedTeamHandler implements ICommandHandler<UpdateFeaturedTeamCommand> {
  constructor(
    @InjectRepository(FeaturedTeamOrmEntity)
    private readonly repo: Repository<FeaturedTeamOrmEntity>,
  ) {}

  async execute(command: UpdateFeaturedTeamCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`FeaturedTeam ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    return this.repo.save(entity);
  }
}
