import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { DeleteCountryCommand } from '@application/commands/country/delete-country.command';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

@CommandHandler(DeleteCountryCommand)
export class DeleteCountryHandler implements ICommandHandler<DeleteCountryCommand> {
  constructor(
    @InjectRepository(CountryOrmEntity)
    private readonly repo: Repository<CountryOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: DeleteCountryCommand) {
    const country = await this.repo.findOne({ where: { id: command.id } });
    if (!country) throw new NotFoundException(`Country ${command.id} not found`);

    await this.repo.remove(country);
    await this.events.publish('country.deleted', { id: command.id });
    return true;
  }
}
