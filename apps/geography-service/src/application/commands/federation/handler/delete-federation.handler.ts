import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { DeleteFederationCommand } from '@application/commands/federation/delete-federation.command';
import { FederationOrmEntity } from '@infrastructure/persistence/postgres/entities/federation.orm-entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

@CommandHandler(DeleteFederationCommand)
export class DeleteFederationHandler implements ICommandHandler<DeleteFederationCommand> {
  constructor(
    @InjectRepository(FederationOrmEntity)
    private readonly repo: Repository<FederationOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: DeleteFederationCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Federation ${command.id} not found`);
    await this.repo.remove(entity);
    await this.events.publish('federation.deleted', { id: command.id });
    return true;
  }
}
