import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CityOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/city.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { CreateCityCommand } from '../create-city.command';

@CommandHandler(CreateCityCommand)
export class CreateCityHandler implements ICommandHandler<CreateCityCommand> {
  constructor(
    @InjectRepository(CityOrmEntity)
    private readonly repo: Repository<CityOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: CreateCityCommand) {
    const entity = this.repo.create({
      name: command.name,
      countryId: command.countryId,
    });
    const saved = await this.repo.save(entity);
    await this.events.publish('city.created', { id: saved.id, ...command });
    return saved;
  }
}
