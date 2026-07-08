import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetConfederationsQuery } from '../get-confederations.query';
import { ConfederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/confederation.orm-entity';

@QueryHandler(GetConfederationsQuery)
export class GetConfederationsHandler implements IQueryHandler<GetConfederationsQuery> {
  constructor(
    @InjectRepository(ConfederationOrmEntity)
    private readonly repo: Repository<ConfederationOrmEntity>,
  ) {}

  async execute(query: GetConfederationsQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { name: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
