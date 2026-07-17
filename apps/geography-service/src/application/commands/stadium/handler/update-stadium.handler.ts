import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateStadiumCommand } from '@application/commands/stadium/update-stadium.command';
import { StadiumOrmEntity } from '@infrastructure/persistence/postgres/entities/stadium.orm-entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';

@CommandHandler(UpdateStadiumCommand)
export class UpdateStadiumHandler implements ICommandHandler<UpdateStadiumCommand> {
  constructor(
    @InjectRepository(StadiumOrmEntity)
    private readonly repo: Repository<StadiumOrmEntity>,
    private readonly events: EventPublisher,
  ) { }

  async execute(command: UpdateStadiumCommand) {
    const { input } = command;

    const preload = await this.repo.preload({
      ...input,
    });

    if (!preload) {
      throw new NotFoundException(`Stadium with id: ${input.id} not found`);
    }
    const saved = await this.repo.save(preload);
    await this.events.publish('stadium.updated', {
      id: saved.id,
      name: saved.name,
    });
    return saved;
  }
}
