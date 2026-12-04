import { CreateStadiumCommand } from '@application/commands/stadium/create-stadium.command';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';
import { StadiumOrmEntity } from '@infrastructure/persistence/postgres/entities/stadium.orm-entity';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';


@CommandHandler(CreateStadiumCommand)
export class CreateStadiumHandler implements ICommandHandler<CreateStadiumCommand> {
  constructor(
    @InjectRepository(StadiumOrmEntity)
    private readonly repo: Repository<StadiumOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: CreateStadiumCommand) {

    const { input } = command

    const entity = this.repo.create({
      ...input
    });
    const saved = await this.repo.save(entity);
    await this.events.publish('stadium.created', { id: saved.id, ...command });
    return saved;
  }
}
