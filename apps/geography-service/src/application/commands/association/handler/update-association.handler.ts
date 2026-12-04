import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateAssociationCommand } from '@application/commands/association/update-association.command';
import { AssociationOrmEntity } from '@infrastructure/persistence/postgres/entities/association.orm.entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

@CommandHandler(UpdateAssociationCommand)
export class UpdateAssociationHandler implements ICommandHandler<UpdateAssociationCommand> {
  constructor(
    @InjectRepository(AssociationOrmEntity)
    private readonly repo: Repository<AssociationOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: UpdateAssociationCommand) {
    const { input } = command;

    const preload = await this.repo.preload({
      ...input,
    });

    if (!preload) {
      throw new NotFoundException(`Association with id: ${input.id} not found`);
    }
    const saved = await this.repo.save(preload);
    await this.events.publish('association.updated', {
      ...input
    });
    return saved;
  }
}
