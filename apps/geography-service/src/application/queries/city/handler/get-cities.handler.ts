import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetCitiesQuery } from '../get-cities.query';
import { CityOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/city.orm-entity';

@QueryHandler(GetCitiesQuery)
export class GetCitiesHandler implements IQueryHandler<GetCitiesQuery> {
  constructor(
    @InjectRepository(CityOrmEntity)
    private readonly repo: Repository<CityOrmEntity>,
  ) {}

  async execute(query: GetCitiesQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { name: 'ASC' },
      relations: ['country'],
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
