import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';
import { UpdateCompetitionCommand } from '../update-competition.command';

@CommandHandler(UpdateCompetitionCommand)
export class UpdateCompetitionHandler implements ICommandHandler<UpdateCompetitionCommand> {
  constructor(
    @InjectRepository(CompetitionOrmEntity)
    private readonly repo: Repository<CompetitionOrmEntity>,
  ) {}

  async execute(command: UpdateCompetitionCommand) {
    const { input } = command;
    const preload = await this.repo.preload({ ...input });
    if (!preload) {
      throw new NotFoundException(`Competition with id: ${input.id} not found`);
    }
    return this.repo.save(preload);
  }
}
