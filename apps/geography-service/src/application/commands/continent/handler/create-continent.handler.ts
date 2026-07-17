import { CreateContinentCommand } from '@application/commands/continent/create-continent.command';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@CommandHandler(CreateContinentCommand)
export class CreateContinentHandler implements ICommandHandler<CreateContinentCommand> {
  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repo: Repository<ContinentOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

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
