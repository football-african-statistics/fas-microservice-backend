import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetMatchesQuery } from '../get-matches.query';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';

@QueryHandler(GetMatchesQuery)
export class GetMatchesHandler implements IQueryHandler<GetMatchesQuery> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly repo: Repository<MatchOrmEntity>,
  ) {}

  async execute(query: GetMatchesQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
