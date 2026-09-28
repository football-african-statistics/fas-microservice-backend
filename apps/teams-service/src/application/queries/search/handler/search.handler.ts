import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { SearchQuery } from '../search.query';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';

/**
 * Global search across teams-service entities. Matches players and coaches by
 * first OR last name and teams by name (case-insensitive). Each entity type is
 * capped at `limit`. Competitions live in another subgraph and are searched by
 * that service's own `search` query.
 */
@QueryHandler(SearchQuery)
export class SearchHandler implements IQueryHandler<SearchQuery> {
  constructor(
    @InjectRepository(PlayerOrmEntity)
    private readonly playerRepo: Repository<PlayerOrmEntity>,
    @InjectRepository(TeamOrmEntity)
    private readonly teamRepo: Repository<TeamOrmEntity>,
    @InjectRepository(CoachOrmEntity)
    private readonly coachRepo: Repository<CoachOrmEntity>,
  ) {}

  async execute(query: SearchQuery) {
    const term = query.term?.trim();
    if (!term) {
      return { players: [], teams: [], coaches: [] };
    }
    const like = `%${term}%`;
    const take = query.limit;

    const [players, teams, coaches] = await Promise.all([
      this.playerRepo.find({
        where: [{ firstName: ILike(like) }, { lastName: ILike(like) }],
        take,
        order: { lastName: 'ASC' },
      }),
      this.teamRepo.find({ where: { name: ILike(like) }, take, order: { name: 'ASC' } }),
      this.coachRepo.find({
        where: [{ firstName: ILike(like) }, { lastName: ILike(like) }],
        take,
        order: { lastName: 'ASC' },
      }),
    ]);

    return { players, teams, coaches };
  }
}
