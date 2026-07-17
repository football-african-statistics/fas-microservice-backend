import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { DeleteStadiumCommand } from '@application/commands/stadium/delete-stadium.command';
import { StadiumOrmEntity } from '@infrastructure/persistence/postgres/entities/stadium.orm-entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

@CommandHandler(DeleteStadiumCommand)
export class DeleteStadiumHandler implements ICommandHandler<DeleteStadiumCommand> {
  constructor(
    @InjectRepository(StadiumOrmEntity)
    private readonly repo: Repository<StadiumOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: DeleteStadiumCommand) {
    const entity = await this.repo.findOne({ where: { id: command.id } });
    if (!entity) throw new NotFoundException(`Stadium ${command.id} not found`);
    await this.repo.remove(entity);
    await this.events.publish('stadium.deleted', { id: command.id });
    return true;
  }
}
