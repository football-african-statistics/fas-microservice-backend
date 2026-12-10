import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';
import { UpdateAcademyCommand } from '../update-academy.command';
import { GetAcademyByIdQuery } from '@application/queries/academy/get-academy-by-id.query';

@CommandHandler(UpdateAcademyCommand)
export class UpdateAcademyHandler implements ICommandHandler<UpdateAcademyCommand> {
  constructor(
    @InjectRepository(AcademyOrmEntity)
    private readonly repo: Repository<AcademyOrmEntity>,
    private readonly queryBus: QueryBus,
  ) {}

  async execute(command: UpdateAcademyCommand) {
    const { id, ...input } = command.input;
    const existing = await this.repo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Academy not found');
    const patch: Partial<AcademyOrmEntity> = { ...input };
    if (input.countryCode) patch.countryCode = input.countryCode.toUpperCase();
    if (input.gender) patch.gender = input.gender.toUpperCase();
    if (input.ageGroups) {
      patch.ageGroups = [...new Set(input.ageGroups.map(Number))].sort((a, b) => a - b);
    }
    await this.repo.save({ ...existing, ...patch });
    return this.queryBus.execute(new GetAcademyByIdQuery(id));
  }
}
