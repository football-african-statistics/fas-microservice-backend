import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StadiumOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/stadium.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { CreateStadiumCommand } from '../create-stadium.command';

@CommandHandler(CreateStadiumCommand)
export class CreateStadiumHandler implements ICommandHandler<CreateStadiumCommand> {
  constructor(
    @InjectRepository(StadiumOrmEntity)
    private readonly repo: Repository<StadiumOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: CreateStadiumCommand) {
    const entity = this.repo.create({
      name: command.name,
      cityId: command.cityId,
      capacity: command.capacity,
    });
    const saved = await this.repo.save(entity);
    await this.events.publish('stadium.created', { id: saved.id, ...command });
    return saved;
  }
}
