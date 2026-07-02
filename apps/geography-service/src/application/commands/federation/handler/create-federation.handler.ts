import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { CreateFederationCommand } from '../create-federation.command';
import { FederationOrmEntity } from '@infrastructure/persistence/postgres/entities/federation.orm-entity';

@CommandHandler(CreateFederationCommand)
export class CreateFederationHandler implements ICommandHandler<CreateFederationCommand> {
  constructor(
    @InjectRepository(FederationOrmEntity)
    private readonly repo: Repository<FederationOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: CreateFederationCommand) {
    const entity = this.repo.create({
      name: command.name,
      confederation: {
        id: command.confederationId,
      },
      countryCode: command.countryCode.toUpperCase(),
    });
    const saved = await this.repo.save(entity);
    await this.events.publish('federation.created', { id: saved.id, ...command });
    return saved;
  }
}
