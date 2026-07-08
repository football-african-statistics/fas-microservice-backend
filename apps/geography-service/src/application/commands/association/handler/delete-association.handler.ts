import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { AssociationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/association.orm.entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { DeleteAssociationCommand } from '../delete-association.command';

@CommandHandler(DeleteAssociationCommand)
export class DeleteAssociationHandler implements ICommandHandler<DeleteAssociationCommand> {
  constructor(
    @InjectRepository(AssociationOrmEntity)
    private readonly repo: Repository<AssociationOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: DeleteAssociationCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Association ${command.id} not found`);
    await this.repo.remove(entity);
    await this.events.publish('association.deleted', { id: command.id });
    return true;
  }
}
