import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetCompetitionByIdQuery } from '../get-competition-by-id.query';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';

@QueryHandler(GetCompetitionByIdQuery)
export class GetCompetitionByIdHandler implements IQueryHandler<GetCompetitionByIdQuery> {
  constructor(
    @InjectRepository(CompetitionOrmEntity)
    private readonly repo: Repository<CompetitionOrmEntity>,
  ) {}

  async execute(query: GetCompetitionByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
