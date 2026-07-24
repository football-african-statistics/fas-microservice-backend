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
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`FeaturedTeam with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
