import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetTopScorersQuery } from '../get-top-scorers.query';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';

export interface TopScorerRow {
  position: number;
  playerId: string;
  teamId: string;
  goals: number;
}

/**
 * Aggregates goals per player within a stage. Counts GOAL and PENALTY events
 * (OWN_GOAL is excluded — an own goal does not credit a scorer). Results are
 * ordered by goals desc and assigned a 1-based position.
 *
 * playerId/teamId are returned as-is (teams-service UUIDs); the frontend
 * resolves player/team names and the profile link via the teams subgraph.
 */
@QueryHandler(GetTopScorersQuery)
export class GetTopScorersHandler implements IQueryHandler<GetTopScorersQuery> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly eventRepo: Repository<MatchEventOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
  ) {}

  async execute(query: GetTopScorersQuery): Promise<TopScorerRow[]> {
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

    // Aggregate goals per player in SQL.
    const rows = await this.eventRepo
      .createQueryBuilder('e')
      .select('e.player_id', 'playerId')
      .addSelect('e.team_id', 'teamId')
      .addSelect('COUNT(*)', 'goals')
      .where('e.match_id IN (:...matchIds)', { matchIds })
      .andWhere('e.event_type IN (:...types)', { types: ['GOAL', 'PENALTY'] })
      .andWhere('e.player_id IS NOT NULL')
      .groupBy('e.player_id')
      .addGroupBy('e.team_id')
      .orderBy('goals', 'DESC')
      .limit(query.limit)
      .getRawMany<{ playerId: string; teamId: string; goals: string }>();

    return rows.map((r, i) => ({
      position: i + 1,
      playerId: r.playerId,
      teamId: r.teamId,
      goals: Number(r.goals),
    }));
  }
}
