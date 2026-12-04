import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetTeamSeasonAveragesQuery } from '../get-team-season-averages.query';
import { TeamMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/team-match-statistic.orm-entity';

/**
 * Computes a team's average collective statistics across a whole season, on the
 * fly. Walks season → competition → stage → fixture → match and averages the
 * team's per-match stats. Recomputed on every query, so it always reflects the
 * latest recorded statistics (no stored aggregate to keep in sync).
 */
@QueryHandler(GetTeamSeasonAveragesQuery)
export class GetTeamSeasonAveragesHandler implements IQueryHandler<GetTeamSeasonAveragesQuery> {
  constructor(
    @InjectRepository(TeamMatchStatisticOrmEntity)
    private readonly repo: Repository<TeamMatchStatisticOrmEntity>,
  ) {}

  async execute(query: GetTeamSeasonAveragesQuery) {
    const { seasonId, teamId } = query;

    const row = await this.repo
      .createQueryBuilder('s')
      .innerJoin('matches', 'm', 'm.match_id = s.match_id')
      .innerJoin('fixtures', 'f', 'f.fixture_id = m.fixture_id')
      .innerJoin('stages', 'st', 'st.stage_id = f.stage_id')
      .innerJoin('competitions', 'c', 'c.competition_id = st.competition_id')
      .where('c.season_id = :seasonId', { seasonId })
      .andWhere('s.team_id = :teamId', { teamId })
      .select('COUNT(*)', 'matchesCounted')
      .addSelect('AVG(s.possession)', 'avgPossession')
      .addSelect('AVG(s.total_shots)', 'avgTotalShots')
      .addSelect('AVG(s.shots_on_target)', 'avgShotsOnTarget')
      .addSelect('AVG(s.corners)', 'avgCorners')
      .addSelect('AVG(s.fouls)', 'avgFouls')
      .addSelect('AVG(s.offsides)', 'avgOffsides')
      .getRawOne<{
        matchesCounted: string;
        avgPossession: string | null;
        avgTotalShots: string | null;
        avgShotsOnTarget: string | null;
        avgCorners: string | null;
        avgFouls: string | null;
        avgOffsides: string | null;
      }>();

    const num = (v: string | null | undefined): number | undefined =>
      v == null ? undefined : Math.round(Number(v) * 10) / 10;

    return {
      seasonId,
      teamId,
      matchesCounted: Number(row?.matchesCounted ?? 0),
      avgPossession: num(row?.avgPossession),
      avgTotalShots: num(row?.avgTotalShots),
      avgShotsOnTarget: num(row?.avgShotsOnTarget),
      avgCorners: num(row?.avgCorners),
      avgFouls: num(row?.avgFouls),
      avgOffsides: num(row?.avgOffsides),
    };
  }
}
