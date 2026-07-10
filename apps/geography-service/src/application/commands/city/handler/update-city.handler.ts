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
  ) {}

  async execute(command: UpdateCityCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`City ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    const saved = await this.repo.save(entity);
    await this.events.publish('city.updated', {
      id: saved.id,
      name: saved.name,
    });
    return saved;
  }
}
