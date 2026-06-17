import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { ContinentOrmEntity } from '../../../infrastructure/persistence/postgres/entities/continent.orm-entity';
import { EventPublisher } from '../../../infrastructure/messaging/event-publisher';
import { UpdateContinentCommand } from '../update-continent.command';

@CommandHandler(UpdateContinentCommand)
export class UpdateContinentHandler implements ICommandHandler<UpdateContinentCommand> {
  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repo: Repository<ContinentOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: UpdateContinentCommand) {
    const { id, ...updates } = command;
    const continent = await this.repo.findOne({ where: { id } });
    if (!continent) throw new NotFoundException(`Continent ${id} not found`);

    Object.assign(
      continent,
      Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)),
    );
    const saved = await this.repo.save(continent);
    await this.events.publish('continent.updated', {
      id: saved.id,
      name: saved.name,
      code: saved.code,
    });
    return saved;
  }
}
