import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CountryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/country.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { CreateCountryCommand } from '../create-country.command';

@CommandHandler(CreateCountryCommand)
export class CreateCountryHandler implements ICommandHandler<CreateCountryCommand> {
  constructor(
    @InjectRepository(CountryOrmEntity)
    private readonly repo: Repository<CountryOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: CreateCountryCommand) {
    const country = this.repo.create({
      name: command.name,
      isoCode: command.isoCode.toUpperCase(),
      cafMember: command.cafMember,
      continent: {
        id: command.continentId,
      },
    });

    const saved = await this.repo.save(country);

    // Sync read model via event
    await this.events.publish('country.created', { id: saved.id, ...command });

    return saved;
  }
}
