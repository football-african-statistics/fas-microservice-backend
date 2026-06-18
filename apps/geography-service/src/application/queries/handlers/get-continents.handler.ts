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
    const { page, limit } = query;

    const [items, total] = await this.repo.findAndCount({ skip: page, take: limit });

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
