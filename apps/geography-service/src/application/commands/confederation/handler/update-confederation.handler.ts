import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { UpdateConfederationCommand } from '../update-confederation.command';

@CommandHandler(UpdateConfederationCommand)
export class UpdateConfederationHandler implements ICommandHandler<UpdateConfederationCommand> {
  constructor(
    @InjectRepository(ConfederationOrmEntity)
    private readonly repo: Repository<ConfederationOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: UpdateConfederationCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`Confederation ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    const saved = await this.repo.save(entity);
    await this.events.publish('confederation.updated', {
      id: saved.id,
      name: saved.name,
      acronym: saved.acronym,
    });
    return saved;
  }
}
