import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { buildPaginationMeta } from '@fas/shared';
import { GetCountriesQuery } from '../get-countries.query';
import { ILike, Repository } from 'typeorm';
import slugify from 'slugify';
import { InjectRepository } from '@nestjs/typeorm';
import { CountryOrmEntity } from '@infrastructure/persistence/postgres/entities/country.orm-entity';

@QueryHandler(GetCountriesQuery)
export class GetCountriesHandler implements IQueryHandler<GetCountriesQuery> {
  constructor(
    @InjectRepository(CountryOrmEntity)
    private readonly repository: Repository<CountryOrmEntity>,
  ) { }

  async execute(query: GetCountriesQuery) {
    const { page, limit, name } = query;
    const [items, total] = await this.repository.findAndCount({
      ...(name && {
        where: {
          slug: ILike(`%${slugify(String(name), { lower: true })}%`),
        },
      }),
      skip: (page - 1) * limit,
      take: limit,
    });

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
