import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetStagesQuery } from '../get-stages.query';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';

@QueryHandler(GetStagesQuery)
export class GetStagesHandler implements IQueryHandler<GetStagesQuery> {
  constructor(
    @InjectRepository(StageOrmEntity)
    private readonly repo: Repository<StageOrmEntity>,
  ) {}

  async execute(query: GetStagesQuery) {
    const { page, limit, competitionId } = query;
    const [items, total] = await this.repo.findAndCount({
      where: competitionId ? { competitionId } : undefined,
      skip: (page - 1) * limit,
      take: limit,
      order: { sortOrder: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
