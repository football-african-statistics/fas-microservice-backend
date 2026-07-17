import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { DeleteCityCommand } from '@application/commands/city/delete-city.command';
import { CityOrmEntity } from '@infrastructure/persistence/postgres/entities/city.orm-entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

@CommandHandler(DeleteCityCommand)
export class DeleteCityHandler implements ICommandHandler<DeleteCityCommand> {
  constructor(
    @InjectRepository(CityOrmEntity)
    private readonly repo: Repository<CityOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: DeleteCityCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`City ${command.id} not found`);
    await this.repo.remove(entity);
    await this.events.publish('city.deleted', { id: command.id });
    return true;
  }
}
