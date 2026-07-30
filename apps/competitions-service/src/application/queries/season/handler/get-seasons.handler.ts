import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetSeasonsQuery } from '../get-seasons.query';
import { SeasonOrmEntity } from '@infrastructure/persistence/postgres/entities/season.orm-entity';

@QueryHandler(GetSeasonsQuery)
export class GetSeasonsHandler implements IQueryHandler<GetSeasonsQuery> {
  constructor(
    @InjectRepository(SeasonOrmEntity)
    private readonly repo: Repository<SeasonOrmEntity>,
  ) {}

  async execute(query: GetSeasonsQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
