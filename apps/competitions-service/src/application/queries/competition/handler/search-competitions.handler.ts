import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { SearchCompetitionsQuery } from '../search-competitions.query';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';

/**
 * Global search entry point for competitions (by name), used by the web's
 * cross-service global search. Capped at `limit`.
 */
@QueryHandler(SearchCompetitionsQuery)
export class SearchCompetitionsHandler implements IQueryHandler<SearchCompetitionsQuery> {
  constructor(
    @InjectRepository(CompetitionOrmEntity)
    private readonly repo: Repository<CompetitionOrmEntity>,
  ) {}

  async execute(query: SearchCompetitionsQuery) {
    const term = query.term?.trim();
    if (!term) return [];
    return this.repo.find({
      where: { name: ILike(`%${term}%`) },
      take: query.limit,
      order: { name: 'ASC' },
    });
  }
}
