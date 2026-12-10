import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';
import { CreateAcademyCommand } from '../create-academy.command';

@CommandHandler(CreateAcademyCommand)
export class CreateAcademyHandler implements ICommandHandler<CreateAcademyCommand> {
  constructor(
    @InjectRepository(AcademyOrmEntity)
    private readonly repo: Repository<AcademyOrmEntity>,
  ) {}

  async execute(command: CreateAcademyCommand) {
    const input = command.input;
    const entity = this.repo.create({
      ...input,
      countryCode: input.countryCode.toUpperCase(),
      gender: (input.gender ?? 'UNKNOWN').toUpperCase(),
      ageGroups: [...new Set((input.ageGroups ?? []).map(Number))].sort((a, b) => a - b),
    });
    return this.repo.save(entity);
  }
}
