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
    const { page, limit, name, teamId } = query;

    // teamId filters the squad of a team; name matches first OR last name.
    // When both are present, teamId must apply to each name branch (AND).
    let where: Record<string, unknown> | Record<string, unknown>[] | undefined;
    if (name && teamId) {
      where = [
        { teamId, lastName: ILike(`%${name}%`) },
        { teamId, firstName: ILike(`%${name}%`) },
      ];
    } else if (name) {
      where = [{ lastName: ILike(`%${name}%`) }, { firstName: ILike(`%${name}%`) }];
    } else if (teamId) {
      where = { teamId };
    } else {
      where = undefined;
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
