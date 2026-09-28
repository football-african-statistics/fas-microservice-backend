import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetCoachHistoriesQuery } from '../get-coach-histories.query';
import { CoachHistoryOrmEntity } from '@infrastructure/persistence/postgres/entities/coach-history.orm-entity';

@QueryHandler(GetCoachHistoriesQuery)
export class GetCoachHistoriesHandler implements IQueryHandler<GetCoachHistoriesQuery> {
  constructor(
    @InjectRepository(CoachHistoryOrmEntity)
    private readonly repo: Repository<CoachHistoryOrmEntity>,
  ) {}

  async execute(query: GetCoachHistoriesQuery) {
    const { page, limit, coachId } = query;
    const [items, total] = await this.repo.findAndCount({
      where: coachId ? { coachId } : undefined,
      skip: (page - 1) * limit,
      take: limit,
      order: { startYear: 'DESC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
