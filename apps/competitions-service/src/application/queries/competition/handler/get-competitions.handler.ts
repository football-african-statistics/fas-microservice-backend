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
    const { page, limit, name } = query;

    const where = name ? { name: ILike(`%${name}%`) } : undefined;

    const [items, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      order: { name: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
