import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { FeaturedCountryOrmEntity } from '@infrastructure/persistence/postgres/entities/featured-country.orm-entity';
import { DeleteFeaturedCountryCommand } from '../delete-featured-country.command';

@CommandHandler(DeleteFeaturedCountryCommand)
export class DeleteFeaturedCountryHandler implements ICommandHandler<DeleteFeaturedCountryCommand> {
  constructor(
    @InjectRepository(FeaturedCountryOrmEntity)
    private readonly repo: Repository<FeaturedCountryOrmEntity>,
  ) {}

  async execute(command: DeleteFeaturedCountryCommand) {
    const existing = await this.repo.findOne({ where: { id: command.id } });
    if (!existing) throw new NotFoundException(`Featured country ${command.id} not found`);
    await this.repo.remove(existing);
    return true;
  }
}
