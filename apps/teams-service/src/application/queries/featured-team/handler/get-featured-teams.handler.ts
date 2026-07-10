import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetFeaturedTeamsQuery } from '../get-featured-teams.query';
import { FeaturedTeamOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/featured-team.orm-entity';

@QueryHandler(GetFeaturedTeamsQuery)
export class GetFeaturedTeamsHandler implements IQueryHandler<GetFeaturedTeamsQuery> {
  constructor(
    @InjectRepository(FeaturedTeamOrmEntity)
    private readonly repo: Repository<FeaturedTeamOrmEntity>,
  ) {}

  async execute(query: GetFeaturedTeamsQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
      relations: ['team'],
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
