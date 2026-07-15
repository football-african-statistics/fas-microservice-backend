import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RefereeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/referee.orm-entity';
import { CreateRefereeCommand } from '../create-referee.command';

@CommandHandler(CreateRefereeCommand)
export class CreateRefereeHandler implements ICommandHandler<CreateRefereeCommand> {
  constructor(
    @InjectRepository(RefereeOrmEntity)
    private readonly repo: Repository<RefereeOrmEntity>,
  ) {}

  async execute(command: CreateRefereeCommand) {
    const entity = this.repo.create({
      federationId: command.federationId,
      firstName: command.firstName,
      lastName: command.lastName,
      dateOfBirth: command.dateOfBirth,
      badgeType: command.badgeType,
      nationality: command.nationality,
      city: command.city,
      isFifaBadge: command.isFifaBadge ?? false,
      refereeDivision: command.refereeDivision ?? 1,
    });
    return this.repo.save(entity);
  }
}
