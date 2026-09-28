import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetPlayersQuery } from '../get-players.query';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { flattenAttributeScores } from './flatten-attribute-scores';

@QueryHandler(GetPlayersQuery)
export class GetPlayersHandler implements IQueryHandler<GetPlayersQuery> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly repo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(query: GetPlayersQuery) {
    const { page, limit, name, teamId, nationality, position } = query;

    // Exact-match filters are ANDed together; `name` matches first OR last name,
    // so when it's present each branch must also carry the exact filters.
    const base: Record<string, unknown> = {};
    if (teamId) base.teamId = teamId;
    if (nationality) base.nationality = nationality;
    if (position) base.position = position;

    let where: Record<string, unknown> | Record<string, unknown>[] | undefined;
    if (name) {
      where = [
        { ...base, lastName: ILike(`%${name}%`) },
        { ...base, firstName: ILike(`%${name}%`) },
      ];
    } else {
      where = Object.keys(base).length ? base : undefined;
    }

    const [items, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      order: { lastName: 'ASC' },
      relations: [
        'team',
        'internationalCaps',
        'achievements',
        'attributeScores',
        'attributeScores.attribute',
      ],
    });
    items.forEach(flattenAttributeScores);
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
