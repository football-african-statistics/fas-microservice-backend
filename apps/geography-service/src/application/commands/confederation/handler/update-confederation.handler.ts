import { UpdateConfederationCommand } from '@application/commands/confederation/update-confederation.command';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';
import { ConfederationOrmEntity } from '@infrastructure/persistence/postgres/entities/confederation.orm-entity';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';

@CommandHandler(UpdateConfederationCommand)
export class UpdateConfederationHandler implements ICommandHandler<UpdateConfederationCommand> {
  constructor(
    @InjectRepository(ConfederationOrmEntity)
    private readonly repo: Repository<ConfederationOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: UpdateConfederationCommand) {
    const { input } = command;

    const preload = await this.repo.preload({
      ...input,
    });
    if (!preload) throw new NotFoundException(`Confederation with id: ${input.id} not found`);
    const saved = await this.repo.save(preload);
    await this.events.publish('confederation.updated', {
      ...input
    });
    return saved;
  }
}
