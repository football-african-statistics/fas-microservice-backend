import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { StadiumOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/stadium.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { UpdateStadiumCommand } from '../update-stadium.command';

@CommandHandler(UpdateStadiumCommand)
export class UpdateStadiumHandler implements ICommandHandler<UpdateStadiumCommand> {
  constructor(
    @InjectRepository(StadiumOrmEntity)
    private readonly repo: Repository<StadiumOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: UpdateStadiumCommand) {
    const { id, ...updates } = command;
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException(`Stadium ${id} not found`);
    Object.assign(
      entity,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    const saved = await this.repo.save(entity);
    await this.events.publish('stadium.updated', {
      id: saved.id,
      name: saved.name,
    });
    return saved;
  }
}
