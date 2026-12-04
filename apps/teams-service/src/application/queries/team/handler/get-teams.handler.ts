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
    const { page, limit, name, federationId, isNationalTeam } = query;

    const base: Record<string, unknown> = {};
    if (federationId) base.federationId = federationId;
    if (isNationalTeam !== undefined) base.isNationalTeam = isNationalTeam;
    if (name) base.name = ILike(`%${name}%`);

    const where = Object.keys(base).length ? base : undefined;

    const [items, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      order: { name: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
