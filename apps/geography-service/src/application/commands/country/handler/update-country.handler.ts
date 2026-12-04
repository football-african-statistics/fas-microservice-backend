import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateCountryCommand } from '@application/commands/country/update-country.command';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

@CommandHandler(UpdateCountryCommand)
export class UpdateCountryHandler implements ICommandHandler<UpdateCountryCommand> {
  constructor(
    @InjectRepository(CountryOrmEntity)
    private readonly repo: Repository<CountryOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: UpdateCountryCommand) {
    const { input } = command;

    const preload = await this.repo.preload({
      ...input,
    });

    if (!preload) {
      throw new NotFoundException(`Country with id: ${input.id} not found`);
    }

    const saved = await this.repo.save(preload);
    await this.events.publish('country.updated', {
      id: saved.id,
      name: saved.name,
      isoCode: saved.isoCode,
      cafMember: saved.cafMember,
    });
    return saved;
  }
}
