import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import slugify from 'slugify';
import { buildPaginationMeta } from '@fas/shared';
import { GetContinentsQuery } from '../get-continents.query';
import { ContinentOrmEntity } from '@infrastructure/persistence/postgres/entities/continent.orm-entity';

@QueryHandler(GetContinentsQuery)
export class GetContinentsHandler implements IQueryHandler<GetContinentsQuery> {
  constructor(
    @InjectRepository(ContinentOrmEntity)
    private readonly repository: Repository<ContinentOrmEntity>,
  ) {}

  async execute(query: GetContinentsQuery) {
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
