import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CityOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/city.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { UpdateCityCommand } from '../update-city.command';

@CommandHandler(UpdateCityCommand)
export class UpdateCityHandler implements ICommandHandler<UpdateCityCommand> {
  constructor(
    @InjectRepository(CityOrmEntity)
    private readonly repo: Repository<CityOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: UpdateCityCommand) {
    const { input } = command;

    const preload = await this.repo.preload({
      ...input,
    });

    if (!preload) {
      throw new NotFoundException(`City with id: ${input.id} not found`);
    }
    const saved = await this.repo.save(preload);
    await this.events.publish('city.updated', {
      id: saved.id,
      name: saved.name,
    });
    return saved;
  }
}
