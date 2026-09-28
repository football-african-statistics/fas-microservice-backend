import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { RefereeOrmEntity } from '@infrastructure/persistence/postgres/entities/referee.orm-entity';
import { LinkRefereeUserCommand } from '../link-referee-user.command';

@CommandHandler(LinkRefereeUserCommand)
export class LinkRefereeUserHandler implements ICommandHandler<LinkRefereeUserCommand> {
  constructor(
    @InjectRepository(RefereeOrmEntity)
    private readonly repo: Repository<RefereeOrmEntity>,
  ) {}

  async execute(command: LinkRefereeUserCommand) {
    const referee = await this.repo.findOne({ where: { id: command.refereeId } });
    if (!referee) {
      throw new NotFoundException(`Referee with id: ${command.refereeId} not found`);
    }
    referee.userId = command.userId ?? undefined;
    return this.repo.save(referee);
  }
}
