import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetMatchByIdQuery } from '../get-match-by-id.query';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';

@QueryHandler(GetMatchByIdQuery)
export class GetMatchByIdHandler implements IQueryHandler<GetMatchByIdQuery> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly repo: Repository<MatchOrmEntity>,
  ) {}

  async execute(query: GetMatchByIdQuery) {
    return this.repo.findOne({ where: { id: query.id } });
  }
}
