import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateContinentCommand } from '@application/commands/continent/update-continent.command';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';
import { EventPublisher } from '@infrastructure/messaging/event-publisher';


@CommandHandler(UpdateContinentCommand)
export class UpdateContinentHandler implements ICommandHandler<UpdateContinentCommand> {
  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repo: Repository<ContinentOrmEntity>,
    private readonly events: EventPublisher,
  ) {}

  async execute(command: UpdateContinentCommand) {
    const { input } = command;

    const preload = await this.repo.preload({
      ...input,
    });

    if (!preload) {
      throw new NotFoundException(`Continent with id: ${input.id} not found`);
    }

    const saved = await this.repo.save(preload);
    await this.events.publish('continent.updated', {
      id: saved.id,
      name: saved.name,
      code: saved.code.toUpperCase(),
    });
    return saved;
  }
}
