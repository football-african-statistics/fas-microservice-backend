import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach.orm-entity';
import { UpdateCoachCommand } from '../update-coach.command';

@CommandHandler(UpdateCoachCommand)
export class UpdateCoachHandler implements ICommandHandler<UpdateCoachCommand> {
  constructor(
    @InjectRepository(CoachOrmEntity)
    private readonly repo: Repository<CoachOrmEntity>,
  ) {}

  async execute(command: UpdateCoachCommand) {
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Coach with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
