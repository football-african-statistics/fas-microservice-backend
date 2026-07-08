import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { AssociationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/association.orm.entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { UpdateAssociationCommand } from '../update-association.command';

@CommandHandler(UpdateAssociationCommand)
export class UpdateAssociationHandler implements ICommandHandler<UpdateAssociationCommand> {
  constructor(
    @InjectRepository(AssociationOrmEntity)
    private readonly repo: Repository<AssociationOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: UpdateAssociationCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`Association ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    const saved = await this.repo.save(entity);
    await this.events.publish('association.updated', {
      id: saved.id,
      name: saved.name,
      code: saved.code,
    });
    return saved;
  }
}
