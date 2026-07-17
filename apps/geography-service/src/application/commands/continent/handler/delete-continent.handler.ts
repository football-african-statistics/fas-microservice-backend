import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { DeleteContinentCommand } from '@application/commands/continent/delete-continent.command';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

@CommandHandler(DeleteContinentCommand)
export class DeleteContinentHandler implements ICommandHandler<DeleteContinentCommand> {
  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repo: Repository<ContinentOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: DeleteContinentCommand) {
    const continent = await this.repo.findOne({ where: { id: command.id } });
    if (!continent) throw new NotFoundException(`Continent ${command.id} not found`);

    await this.repo.remove(continent);
    await this.events.publish('continent.deleted', { id: command.id });
    return true;
  }
}
