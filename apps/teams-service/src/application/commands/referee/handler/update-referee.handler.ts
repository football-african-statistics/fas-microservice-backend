import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { RefereeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/referee.orm-entity';
import { UpdateRefereeCommand } from '../update-referee.command';

@CommandHandler(UpdateRefereeCommand)
export class UpdateRefereeHandler implements ICommandHandler<UpdateRefereeCommand> {
  constructor(
    @InjectRepository(RefereeOrmEntity)
    private readonly repo: Repository<RefereeOrmEntity>,
  ) {}

  async execute(command: UpdateRefereeCommand) {
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Referee with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
