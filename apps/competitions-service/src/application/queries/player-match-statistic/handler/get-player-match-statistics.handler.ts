import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetPlayerMatchStatisticsQuery } from '../get-player-match-statistics.query';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';

/** All players' individual statistics for a match (match-detail view). */
@QueryHandler(GetPlayerMatchStatisticsQuery)
export class GetPlayerMatchStatisticsHandler implements IQueryHandler<GetPlayerMatchStatisticsQuery> {
  constructor(
    @InjectRepository(PlayerMatchStatisticOrmEntity)
    private readonly repo: Repository<PlayerMatchStatisticOrmEntity>,
  ) {}

  async execute(query: GetPlayerMatchStatisticsQuery) {
    const rows = await this.repo.find({ where: { matchId: query.matchId } });
    return rows.map((r) => ({ ...r, distanceCoveredKm: Number(r.distanceCoveredKm) }));
  }
}
