import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { CreateExampleCommand } from '../create-example.command';

/**
 * Command handler: writes to PostgreSQL, publishes domain event.
 * The event handler syncs the read model in MongoDB.
 */
@CommandHandler(CreateExampleCommand)
export class CreateExampleHandler implements ICommandHandler<CreateExampleCommand> {
  constructor(private readonly eventBus: EventBus) {}

  async execute(command: CreateExampleCommand): Promise<{ id: string }> {
    // 1. Create domain entity
    // const entity = new YourEntity(command.name, command.data);

    // 2. Persist to PostgreSQL via repository port
    // await this.writeRepo.save(entity);

    // 3. Publish domain event (syncs read model)
    // this.eventBus.publish(new ExampleCreatedEvent(entity.id, entity.name));

    return { id: 'replace-with-entity-id' };
  }
}
