import { CreateCountryCommand } from '@application/commands/country/create-country.command';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@CommandHandler(CreateCountryCommand)
export class CreateCountryHandler implements ICommandHandler<CreateCountryCommand> {
  constructor(
    @InjectRepository(CountryOrmEntity)
    private readonly repo: Repository<CountryOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: CreateCountryCommand) {

    const { input } = command

    const country = this.repo.create({
      ...input,
      isoCode: input.isoCode.toUpperCase(),
      continent: {
        id: input.continentId,
      },
    });

    const saved = await this.repo.save(country);

    // Sync read model via event
    await this.events.publish('country.created', { id: saved.id, ...input });

    return saved;
  }
}
