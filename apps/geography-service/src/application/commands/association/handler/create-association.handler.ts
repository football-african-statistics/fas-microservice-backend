import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AssociationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/association.orm.entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { CreateAssociationCommand } from '../create-association.command';

@CommandHandler(CreateAssociationCommand)
export class CreateAssociationHandler implements ICommandHandler<CreateAssociationCommand> {
  constructor(
    @InjectRepository(AssociationOrmEntity)
    private readonly repo: Repository<AssociationOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: CreateAssociationCommand) {
    const entity = this.repo.create({
      name: command.name,
      code: command.code.toUpperCase(),
      confederationId: command.confederationId,
    });
    const saved = await this.repo.save(entity);
    await this.events.publish('association.created', { id: saved.id, ...command });
    return saved;
  }
}
