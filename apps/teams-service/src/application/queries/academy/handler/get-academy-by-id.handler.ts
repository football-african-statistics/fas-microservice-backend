import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetAcademyByIdQuery } from '../get-academy-by-id.query';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';

@QueryHandler(GetAcademyByIdQuery)
export class GetAcademyByIdHandler implements IQueryHandler<GetAcademyByIdQuery> {
  constructor(
    @InjectRepository(AcademyOrmEntity)
    private readonly repo: Repository<AcademyOrmEntity>,
  ) {}

  async execute(query: GetAcademyByIdQuery) {
    return this.repo.findOne({
      where: { id: query.id },
      relations: ['seniorTeam'],
    });
  }
}
