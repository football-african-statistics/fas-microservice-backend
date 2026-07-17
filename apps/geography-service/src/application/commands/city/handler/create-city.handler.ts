import { CreateCityCommand } from '@application/commands/city/create-city.command';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';
import { CityOrmEntity } from '@infrastructure/persistence/postgres/entities/city.orm-entity';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@CommandHandler(CreateCityCommand)
export class CreateCityHandler implements ICommandHandler<CreateCityCommand> {
  constructor(
    @InjectRepository(CityOrmEntity)
    private readonly repo: Repository<CityOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: CreateCityCommand) {

    const { input } = command;
    const entity = this.repo.create({
      ...input
    });
    const saved = await this.repo.save(entity);
    await this.events.publish('city.created', { id: saved.id, ...command });
    return saved;
  }
}
