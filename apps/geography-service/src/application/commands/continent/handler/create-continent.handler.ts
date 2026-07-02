import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ContinentOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/continent.orm-entity';
import { EventPublisher } from '../../../../infrastructure/messaging/event-publisher';
import { CreateContinentCommand } from '../create-continent.command';

@CommandHandler(CreateContinentCommand)
export class CreateContinentHandler implements ICommandHandler<CreateContinentCommand> {
  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repo: Repository<ContinentOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: CreateContinentCommand) {
    const { input } = command;

    const continent = this.repo.create({
      name: input.name,
      code: input.code.toUpperCase(),
    });

    const saved = await this.repo.save(continent);
    await this.events.publish('continent.created', { id: saved.id, ...command });
    return saved;
  }
}
