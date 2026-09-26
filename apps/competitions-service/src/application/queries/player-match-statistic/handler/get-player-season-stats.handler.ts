import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetPlayerSeasonStatsQuery } from '../get-player-season-stats.query';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';

/**
 * Aggregates a player's statistics across a whole season, on the fly. Walks
 * season → competition → stage → fixture → match and sums/averages the player's
 * per-match stats. Feeds the player profile read model and rankings.
 */
@QueryHandler(GetPlayerSeasonStatsQuery)
export class GetPlayerSeasonStatsHandler implements IQueryHandler<GetPlayerSeasonStatsQuery> {
  constructor(
    @InjectRepository(PlayerMatchStatisticOrmEntity)
    private readonly repo: Repository<PlayerMatchStatisticOrmEntity>,
  ) {}

  async execute(query: GetPlayerSeasonStatsQuery) {
    const { seasonId, playerId } = query;

    const row = await this.repo
      .createQueryBuilder('s')
      .innerJoin('matches', 'm', 'm.match_id = s.match_id')
      .innerJoin('fixtures', 'f', 'f.fixture_id = m.fixture_id')
      .innerJoin('stages', 'st', 'st.stage_id = f.stage_id')
      .innerJoin('competitions', 'c', 'c.competition_id = st.competition_id')
      .where('c.season_id = :seasonId', { seasonId })
      .andWhere('s.player_id = :playerId', { playerId })
      .select('COUNT(*)', 'appearances')
      .addSelect('COALESCE(SUM(s.minutes_played), 0)', 'totalMinutes')
      .addSelect('COALESCE(SUM(s.goals), 0)', 'totalGoals')
      .addSelect('COALESCE(SUM(s.assists), 0)', 'totalAssists')
      .addSelect('COALESCE(SUM(s.yellow_cards), 0)', 'totalYellowCards')
      .addSelect('COALESCE(SUM(s.red_cards), 0)', 'totalRedCards')
      .addSelect('COALESCE(SUM(s.shots_on_target), 0)', 'totalShotsOnTarget')
      .addSelect('AVG(s.passes_completed)', 'avgPassesCompleted')
      .addSelect('AVG(s.distance_covered_km)', 'avgDistanceKm')
      .getRawOne<{
        appearances: string;
        totalMinutes: string;
        totalGoals: string;
        totalAssists: string;
        totalYellowCards: string;
        totalRedCards: string;
        totalShotsOnTarget: string;
        avgPassesCompleted: string | null;
        avgDistanceKm: string | null;
      }>();

    const avg = (v: string | null | undefined): number | undefined =>
      v == null ? undefined : Math.round(Number(v) * 10) / 10;

    return {
      seasonId,
      playerId,
      appearances: Number(row?.appearances ?? 0),
      totalMinutes: Number(row?.totalMinutes ?? 0),
      totalGoals: Number(row?.totalGoals ?? 0),
      totalAssists: Number(row?.totalAssists ?? 0),
      totalYellowCards: Number(row?.totalYellowCards ?? 0),
      totalRedCards: Number(row?.totalRedCards ?? 0),
      totalShotsOnTarget: Number(row?.totalShotsOnTarget ?? 0),
      avgPassesCompleted: avg(row?.avgPassesCompleted),
      avgDistanceKm: avg(row?.avgDistanceKm),
    };
  }
}
