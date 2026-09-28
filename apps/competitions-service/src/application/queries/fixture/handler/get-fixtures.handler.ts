import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetFixturesQuery } from '../get-fixtures.query';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';

@QueryHandler(GetFixturesQuery)
export class GetFixturesHandler implements IQueryHandler<GetFixturesQuery> {
  constructor(
    @InjectRepository(FixtureOrmEntity)
    private readonly repo: Repository<FixtureOrmEntity>,
  ) {}

  async execute(query: GetFixturesQuery) {
    const { page, limit, stageId } = query;
    const [items, total] = await this.repo.findAndCount({
      where: stageId ? { stageId } : undefined,
      skip: (page - 1) * limit,
      take: limit,
      order: { matchdayNumber: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
