import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { CreateConfederationCommand } from '../create-confederation.command';

@CommandHandler(CreateConfederationCommand)
export class CreateConfederationHandler implements ICommandHandler<CreateConfederationCommand> {
  constructor(
    @InjectRepository(ConfederationOrmEntity)
    private readonly repo: Repository<ConfederationOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: CreateConfederationCommand) {
    const entity = this.repo.create({
      name: command.name,
      acronym: command.acronym.toUpperCase(),
    });
    const saved = await this.repo.save(entity);
    await this.events.publish('confederation.created', { id: saved.id, ...command });
    return saved;
  }
}
