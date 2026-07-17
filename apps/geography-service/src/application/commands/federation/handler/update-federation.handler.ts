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
    const { input } = command;

    const preload = await this.repo.preload({
      ...input,
    });
    if (!preload) throw new NotFoundException(`Federation with id: ${input.id} not found`);
    const saved = await this.repo.save(preload);
    await this.events.publish('federation.updated', {
      id: saved.id,
      name: saved.name,
      countryId: saved.countryId,
    });
    return saved;
  }
}
