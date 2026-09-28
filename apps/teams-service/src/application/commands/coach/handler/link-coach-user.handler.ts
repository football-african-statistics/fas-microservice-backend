import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';
import { LinkCoachUserCommand } from '../link-coach-user.command';

@CommandHandler(LinkCoachUserCommand)
export class LinkCoachUserHandler implements ICommandHandler<LinkCoachUserCommand> {
  constructor(
    @InjectRepository(CoachOrmEntity)
    private readonly repo: Repository<CoachOrmEntity>,
  ) {}

  async execute(command: LinkCoachUserCommand) {
    const coach = await this.repo.findOne({ where: { id: command.coachId } });
    if (!coach) {
      throw new NotFoundException(`Coach with id: ${command.coachId} not found`);
    }
    coach.userId = command.userId ?? undefined;
    return this.repo.save(coach);
  }
}
