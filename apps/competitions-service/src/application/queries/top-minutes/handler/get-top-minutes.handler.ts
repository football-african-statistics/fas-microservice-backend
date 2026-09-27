import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetTopMinutesQuery } from '../get-top-minutes.query';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { TopMinutesPlayerType } from '@interfaces/graphql/types/top-minutes-player.type';

/**
 * Aggregates minutes played per player within a stage. Sums minutes_played from
 * the player_match_statistic rows of the stage's matches, counting appearances
 * (rows with a positive minutes total). Ordered by minutes desc, 1-based rank.
 *
 * Minutes live only in player_match_statistic (single source per match+player);
 * playerId/teamId are teams-service UUIDs resolved by the frontend.
 */
@QueryHandler(GetTopMinutesQuery)
export class GetTopMinutesHandler implements IQueryHandler<GetTopMinutesQuery> {
  constructor(
    @InjectRepository(PlayerMatchStatisticOrmEntity)
    private readonly statRepo: Repository<PlayerMatchStatisticOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
  ) {}

  async execute(query: GetTopMinutesQuery): Promise<TopMinutesPlayerType[]> {
    // Resolve the matches that belong to this stage (via its fixtures).
    const fixtures = await this.fixtureRepo.find({
      where: { stageId: query.stageId },
      select: ['id'],
    });
    const fixtureIds = fixtures.map((f) => f.id);
    if (fixtureIds.length === 0) return [];

    const matches = await this.matchRepo.find({
      where: fixtureIds.map((id) => ({ fixtureId: id })),
      select: ['id'],
    });
    const matchIds = matches.map((m) => m.id);
    if (matchIds.length === 0) return [];

    const rows = await this.statRepo
      .createQueryBuilder('s')
      .select('s.player_id', 'playerId')
      .addSelect('s.team_id', 'teamId')
      .addSelect('COALESCE(SUM(s.minutes_played), 0)', 'minutes')
      .addSelect('COUNT(*) FILTER (WHERE s.minutes_played > 0)', 'appearances')
      .where('s.match_id IN (:...matchIds)', { matchIds })
      .groupBy('s.player_id')
      .addGroupBy('s.team_id')
      .orderBy('minutes', 'DESC')
      .limit(query.limit)
      .getRawMany<{ playerId: string; teamId: string; minutes: string; appearances: string }>();

    return rows.map((r, i) => ({
      position: i + 1,
      playerId: r.playerId,
      teamId: r.teamId,
      minutes: Number(r.minutes),
      appearances: Number(r.appearances),
    }));
  }
}
