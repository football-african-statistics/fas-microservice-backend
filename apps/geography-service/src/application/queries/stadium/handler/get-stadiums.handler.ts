import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetStadiumsQuery } from '../get-stadiums.query';
import { StadiumOrmEntity } from '@infrastructure/persistence/postgres/entities/stadium.orm-entity';

@QueryHandler(GetStadiumsQuery)
export class GetStadiumsHandler implements IQueryHandler<GetStadiumsQuery> {
  constructor(
    @InjectRepository(StadiumOrmEntity)
    private readonly repo: Repository<StadiumOrmEntity>,
  ) {}

  async execute(query: GetStadiumsQuery) {
    const { page, limit, name } = query;

    const where = name ? { name: ILike(`%${name}%`) } : undefined;

    const [items, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      order: { name: 'ASC' },
      relations: ['city'],
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
