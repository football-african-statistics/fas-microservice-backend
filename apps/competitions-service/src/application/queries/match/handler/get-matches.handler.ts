import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetMatchesQuery } from '../get-matches.query';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';

@QueryHandler(GetMatchesQuery)
export class GetMatchesHandler implements IQueryHandler<GetMatchesQuery> {
  constructor(
    @InjectRepository(MatchOrmEntity)
    private readonly repo: Repository<MatchOrmEntity>,
  ) {}

  async execute(query: GetMatchesQuery) {
    const { page, limit, fixtureId, stageId, competitionId, teamId, status, dateFrom, dateTo } =
      query;

    // QueryBuilder is needed because stageId/competitionId require joining the
    // fixture (and, for competitionId, the stage) — they are not columns on the
    // match itself. Direct-column filters are added conditionally.
    const qb = this.repo.createQueryBuilder('m');

    if (stageId || competitionId) {
      qb.innerJoin('fixtures', 'f', 'f.fixture_id = m.fixture_id');
    }
    if (competitionId) {
      qb.innerJoin('stages', 's', 's.stage_id = f.stage_id');
    }

    if (fixtureId) qb.andWhere('m.fixture_id = :fixtureId', { fixtureId });
    if (stageId) qb.andWhere('f.stage_id = :stageId', { stageId });
    if (competitionId) qb.andWhere('s.competition_id = :competitionId', { competitionId });
    if (teamId) {
      qb.andWhere('(m.home_team_id = :teamId OR m.away_team_id = :teamId)', { teamId });
    }
    if (status) qb.andWhere('m.status = :status', { status });
    if (dateFrom) qb.andWhere('m.kick_off >= :dateFrom', { dateFrom });
    if (dateTo) qb.andWhere('m.kick_off <= :dateTo', { dateTo });

    const [items, total] = await qb
      .orderBy('m.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
