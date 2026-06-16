import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CountryOrmEntity } from '../../../infrastructure/persistence/postgres/entities/country.orm-entity';
import { EventPublisher } from '../../../infrastructure/messaging/event-publisher';
import { UpdateCountryCommand } from '../update-country.command';

@CommandHandler(UpdateCountryCommand)
export class UpdateCountryHandler implements ICommandHandler<UpdateCountryCommand> {
  constructor(
    @InjectRepository(CountryOrmEntity)
    private readonly repo: Repository<CountryOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: UpdateCountryCommand) {
    const { id, ...updates } = command;
    const country = await this.repo.findOne({ where: { id } });
    if (!country) throw new NotFoundException(`Country ${id} not found`);

    Object.assign(
      country,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    const saved = await this.repo.save(country);
    await this.events.publish('country.updated', {
      id: saved.id,
      name: saved.name,
      isoCode: saved.isoCode,
      flagEmoji: saved.flagEmoji,
      cafMember: saved.cafMember,
    });
    return saved;
  }
}
