import { CreateConfederationCommand } from '@application/commands/confederation/create-confederation.command';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';
import { ConfederationOrmEntity } from '@infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@CommandHandler(CreateConfederationCommand)
export class CreateConfederationHandler implements ICommandHandler<CreateConfederationCommand> {
  constructor(
    @InjectRepository(ConfederationOrmEntity)
    private readonly repo: Repository<ConfederationOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: CreateConfederationCommand) {

    const { input } = command

    const entity = this.repo.create({
      ...input
    });
    const saved = await this.repo.save(entity);
    await this.events.publish('confederation.created', { id: saved.id, ...command });
    return saved;
  }
}
