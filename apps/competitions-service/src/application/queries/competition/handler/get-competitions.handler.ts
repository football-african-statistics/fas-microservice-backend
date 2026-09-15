import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetCompetitionsQuery } from '../get-competitions.query';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';

@QueryHandler(GetCompetitionsQuery)
export class GetCompetitionsHandler implements IQueryHandler<GetCompetitionsQuery> {
  constructor(
    @InjectRepository(CompetitionOrmEntity)
    private readonly repo: Repository<CompetitionOrmEntity>,
  ) {}

  async execute(query: GetCompetitionsQuery) {
    const { page, limit, name, divisionLevel } = query;

    const where: Record<string, unknown> = {};
    if (name) where.name = ILike(`%${name}%`);
    if (divisionLevel != null) where.divisionLevel = divisionLevel;

    const [items, total] = await this.repo.findAndCount({
      where: Object.keys(where).length ? where : undefined,
      skip: (page - 1) * limit,
      take: limit,
      order: { divisionLevel: 'ASC', name: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
