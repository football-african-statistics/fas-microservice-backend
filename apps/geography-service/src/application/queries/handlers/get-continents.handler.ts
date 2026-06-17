import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetContinentsQuery } from '../get-continents.query';
import { ContinentOrmEntity } from '../../../infrastructure/persistence/postgres/entities/continent.orm-entity';

@QueryHandler(GetContinentsQuery)
export class GetContinentsHandler implements IQueryHandler<GetContinentsQuery> {
  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repo: Repository<ContinentOrmEntity>,
  ) {}

  async execute(query: GetContinentsQuery) {
    const page = Math.max(1, query.page);
    const limit = Math.max(1, Math.min(100, query.limit));
    const skip = (page - 1) * limit;

    const [items, total] = await this.repo.findAndCount({ skip, take: limit });

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
