import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { DeleteConfederationCommand } from '../delete-confederation.command';

@CommandHandler(DeleteConfederationCommand)
export class DeleteConfederationHandler implements ICommandHandler<DeleteConfederationCommand> {
  constructor(
    @InjectRepository(ConfederationOrmEntity)
    private readonly repo: Repository<ConfederationOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: DeleteConfederationCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Confederation ${command.id} not found`);
    await this.repo.remove(entity);
    await this.events.publish('confederation.deleted', { id: command.id });
    return true;
  }
}
