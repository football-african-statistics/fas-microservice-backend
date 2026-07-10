import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetPlayersQuery } from '../get-players.query';
import { PlayerOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/player.orm-entity';

@QueryHandler(GetPlayersQuery)
export class GetPlayersHandler implements IQueryHandler<GetPlayersQuery> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly repo: Repository<PlayerOrmEntity>,
  ) {}

  async execute(query: GetPlayersQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { lastName: 'ASC' },
      relations: ['team'],
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
