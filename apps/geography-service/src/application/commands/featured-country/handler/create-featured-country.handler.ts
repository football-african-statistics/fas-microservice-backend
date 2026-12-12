import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FeaturedCountryOrmEntity } from '@infrastructure/persistence/postgres/entities/featured-country.orm-entity';
import { CreateFeaturedCountryCommand } from '../create-featured-country.command';

@CommandHandler(CreateFeaturedCountryCommand)
export class CreateFeaturedCountryHandler implements ICommandHandler<CreateFeaturedCountryCommand> {
  constructor(
    @InjectRepository(FeaturedCountryOrmEntity)
    private readonly repo: Repository<FeaturedCountryOrmEntity>,
  ) {}

  async execute(command: CreateFeaturedCountryCommand) {
    const entity = this.repo.create({ ...command.input });
    const saved = await this.repo.save(entity);
    return this.repo.findOne({ where: { id: saved.id }, relations: ['country'] });
  }
}
