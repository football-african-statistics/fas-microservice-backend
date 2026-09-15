import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetTeamMatchStatisticsQuery } from '../get-team-match-statistics.query';
import { TeamMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/team-match-statistic.orm-entity';

/** Both teams' collective statistics for a match (match-detail view). */
@QueryHandler(GetTeamMatchStatisticsQuery)
export class GetTeamMatchStatisticsHandler implements IQueryHandler<GetTeamMatchStatisticsQuery> {
  constructor(
    @InjectRepository(TeamMatchStatisticOrmEntity)
    private readonly repo: Repository<TeamMatchStatisticOrmEntity>,
  ) {}

  async execute(query: GetTeamMatchStatisticsQuery) {
    return this.repo.find({ where: { matchId: query.matchId } });
  }
}
