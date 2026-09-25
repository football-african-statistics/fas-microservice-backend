import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetTopMinutesQuery } from '../get-top-minutes.query';
import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { TopMinutesPlayerType } from '@interfaces/graphql/types/top-minutes-player.type';

/**
 * Aggregates minutes played per player within a stage. Sums minutes_played from
 * the lineup rows of the stage's matches, counting appearances (rows with a
 * positive minutes total). Ordered by minutes desc with a 1-based position.
 *
 * playerId/teamId are returned as-is (teams-service UUIDs); the frontend resolves
 * names and the profile link via the teams subgraph.
 */
@QueryHandler(GetTopMinutesQuery)
export class GetTopMinutesHandler implements IQueryHandler<GetTopMinutesQuery> {
  constructor(
    @InjectRepository(MatchLineupOrmEntity)
    private readonly lineupRepo: Repository<MatchLineupOrmEntity>,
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

    const rows = await this.lineupRepo
      .createQueryBuilder('l')
      .select('l.player_id', 'playerId')
      .addSelect('l.team_id', 'teamId')
      .addSelect('COALESCE(SUM(l.minutes_played), 0)', 'minutes')
      .addSelect('COUNT(*) FILTER (WHERE l.minutes_played > 0)', 'appearances')
      .where('l.match_id IN (:...matchIds)', { matchIds })
      .andWhere('l.player_id IS NOT NULL')
      .andWhere('l.minutes_played IS NOT NULL')
      .groupBy('l.player_id')
      .addGroupBy('l.team_id')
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
