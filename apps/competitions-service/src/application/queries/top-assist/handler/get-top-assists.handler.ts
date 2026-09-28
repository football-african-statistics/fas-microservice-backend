import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetTopAssistsQuery } from '../get-top-assists.query';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';

export interface TopAssistRow {
  position: number;
  playerId: string;
  teamId: string;
  assists: number;
}

/**
 * Aggregates assists per player within a stage from ASSIST match events, ordered
 * by assists desc with a 1-based position. Mirrors the top-scorers aggregation.
 * playerId/teamId are teams-service UUIDs, resolved by the teams subgraph.
 */
@QueryHandler(GetTopAssistsQuery)
export class GetTopAssistsHandler implements IQueryHandler<GetTopAssistsQuery> {
  constructor(
    @InjectRepository(MatchEventOrmEntity)
    private readonly eventRepo: Repository<MatchEventOrmEntity>,
    @InjectRepository(FixtureOrmEntity)
    private readonly fixtureRepo: Repository<FixtureOrmEntity>,
    @InjectRepository(MatchOrmEntity)
    private readonly matchRepo: Repository<MatchOrmEntity>,
  ) {}

  async execute(query: GetTopAssistsQuery): Promise<TopAssistRow[]> {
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

    const rows = await this.eventRepo
      .createQueryBuilder('e')
      .select('e.player_id', 'playerId')
      .addSelect('e.team_id', 'teamId')
      .addSelect('COUNT(*)', 'assists')
      .where('e.match_id IN (:...matchIds)', { matchIds })
      .andWhere('e.event_type = :type', { type: 'ASSIST' })
      .andWhere('e.player_id IS NOT NULL')
      .groupBy('e.player_id')
      .addGroupBy('e.team_id')
      .orderBy('assists', 'DESC')
      .limit(query.limit)
      .getRawMany<{ playerId: string; teamId: string; assists: string }>();

    return rows.map((r, i) => ({
      position: i + 1,
      playerId: r.playerId,
      teamId: r.teamId,
      assists: Number(r.assists),
    }));
  }
}
