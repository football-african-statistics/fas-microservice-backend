import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetTeamsQuery } from '../get-teams.query';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';

@QueryHandler(GetTeamsQuery)
export class GetTeamsHandler implements IQueryHandler<GetTeamsQuery> {
  constructor(
    @InjectRepository(TeamOrmEntity)
    private readonly repo: Repository<TeamOrmEntity>,
  ) {}

  async execute(query: GetTeamsQuery) {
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
