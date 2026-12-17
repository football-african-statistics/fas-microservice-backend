import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetStandingsQuery } from '../get-standings.query';
import { StandingOrmEntity } from '@infrastructure/persistence/postgres/entities/standing.orm-entity';
import { StandingsCacheService } from '@infrastructure/cache/standings-cache.service';

@QueryHandler(GetStandingsQuery)
export class GetStandingsHandler implements IQueryHandler<GetStandingsQuery> {
  constructor(
    @InjectRepository(StandingOrmEntity)
    private readonly repo: Repository<StandingOrmEntity>,
    private readonly standingsCache: StandingsCacheService,
  ) {}

  async execute(query: GetStandingsQuery) {
    const cached = await this.standingsCache.getSnapshot<StandingOrmEntity>(query.stageId);
    if (cached) {
      const rehydrated = this.rehydrateAll(cached.standings);
      // A partially written/legacy cache row is not a valid read model.
      // Treat it as a miss instead of exposing invalid values to GraphQL.
      if (rehydrated) return rehydrated;
    }

    // Capture the version before reading PostgreSQL. If a recalculation
    // invalidates while this query is in flight, setIfVersion discards the
    // stale result instead of restoring it after the fresh write.
    const version = await this.standingsCache.version(query.stageId);
    const standings = await this.repo.find({
      where: { stageId: query.stageId },
      order: { points: 'DESC', goalDifference: 'DESC', goalsFor: 'DESC' },
    });
    await this.standingsCache.setIfVersion(query.stageId, standings, version);
    return standings;
  }

  /**
   * Redis stores JSON, so Date columns arrive as strings. NestJS's built-in
   * DateTime scalar only serializes Date instances, so restore the shape the
   * GraphQL contract had before the cache was introduced.
   */
  private rehydrateAll(standings: StandingOrmEntity[]): StandingOrmEntity[] | null {
    const result: StandingOrmEntity[] = [];
    for (const standing of standings) {
      const value = standing.updatedAt as unknown;
      // JSON has no Date type; null/empty must be a cache miss, not 1970.
      if (value === null || value === undefined || value === '') return null;
      const updatedAt = value instanceof Date ? value : new Date(value as string);
      if (!Number.isFinite(updatedAt.getTime())) return null;
      result.push({ ...standing, updatedAt });
    }
    return result;
  }
}
