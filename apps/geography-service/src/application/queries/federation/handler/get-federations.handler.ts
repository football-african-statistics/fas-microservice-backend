import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetFederationsQuery } from '../get-federations.query';
import { FederationOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/federation.orm-entity';

@QueryHandler(GetFederationsQuery)
export class GetFederationsHandler implements IQueryHandler<GetFederationsQuery> {
  constructor(
    @InjectRepository(FederationOrmEntity)
    private readonly repo: Repository<FederationOrmEntity>,
  ) {}

  async execute(query: GetFederationsQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { name: 'ASC' },
      relations: ['confederation', 'country'],
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
