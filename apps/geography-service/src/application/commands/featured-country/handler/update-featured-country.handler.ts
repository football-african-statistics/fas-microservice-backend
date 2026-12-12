import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { FeaturedCountryOrmEntity } from '@infrastructure/persistence/postgres/entities/featured-country.orm-entity';
import { UpdateFeaturedCountryCommand } from '../update-featured-country.command';

@CommandHandler(UpdateFeaturedCountryCommand)
export class UpdateFeaturedCountryHandler implements ICommandHandler<UpdateFeaturedCountryCommand> {
  constructor(
    @InjectRepository(FeaturedCountryOrmEntity)
    private readonly repo: Repository<FeaturedCountryOrmEntity>,
  ) {}

  async execute(command: UpdateFeaturedCountryCommand) {
    const { id, ...input } = command.input;
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException(`Featured country ${id} not found`);
    const saved = await this.repo.save({ ...existing, ...input });
    return this.repo.findOne({ where: { id: saved.id }, relations: ['country'] });
  }
}
