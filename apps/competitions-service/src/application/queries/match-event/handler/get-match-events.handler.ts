import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetMatchEventsQuery } from '../get-match-events.query';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';

@QueryHandler(GetMatchEventsQuery)
export class GetMatchEventsHandler implements IQueryHandler<GetMatchEventsQuery> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly repo: Repository<MatchEventOrmEntity>,
  ) {}

  async execute(query: GetMatchEventsQuery) {
    const { page, limit, matchId } = query;
    const [items, total] = await this.repo.findAndCount({
      where: matchId ? { matchId } : undefined,
      skip: (page - 1) * limit,
      take: limit,
      order: { minute: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
