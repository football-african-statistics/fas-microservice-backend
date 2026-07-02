import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { FederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/federation.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { UpdateFederationCommand } from '../update-federation.command';

@CommandHandler(UpdateFederationCommand)
export class UpdateFederationHandler implements ICommandHandler<UpdateFederationCommand> {
  constructor(
    @InjectRepository(FederationOrmEntity)
    private readonly repo: Repository<FederationOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: UpdateFederationCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`Federation ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    const saved = await this.repo.save(entity);
    await this.events.publish('federation.updated', {
      id: saved.id,
      name: saved.name,
      countryCode: saved.countryCode,
    });
    return saved;
  }
}
