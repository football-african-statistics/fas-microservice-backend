import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FeaturedTeamOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/featured-team.orm-entity';
import { CreateFeaturedTeamCommand } from '../create-featured-team.command';

@CommandHandler(CreateFeaturedTeamCommand)
export class CreateFeaturedTeamHandler implements ICommandHandler<CreateFeaturedTeamCommand> {
  constructor(
    @InjectRepository(FeaturedTeamOrmEntity)
    private readonly repo: Repository<FeaturedTeamOrmEntity>,
  ) {}

  async execute(command: CreateFeaturedTeamCommand) {
    const entity = this.repo.create({ ...command.input });
    return this.repo.save(entity);
  }
}
