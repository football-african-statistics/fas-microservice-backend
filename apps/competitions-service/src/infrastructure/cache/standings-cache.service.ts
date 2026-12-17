import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { redisConnectionOptions } from '@fas/shared';

export const STANDINGS_CACHE_PREFIX = 'fas:standings:';
export const STANDINGS_CACHE_VERSION_PREFIX = 'fas:standings:version:';
export const STANDINGS_CACHE_TTL_SECONDS = 300;

export interface StandingsCacheSnapshot<T> {
  standings: T[];
  version: number;
}

/**
 * Read-through cache for the public standings read model (FP-70 / FP-244).
 *
 * The database remains the source of truth. A cache miss or a Redis outage
 * falls back to PostgreSQL. Standings are invalidated after the recalculation
 * transaction is persisted and before the realtime event is published.
 */
@Injectable()
export class StandingsCacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StandingsCacheService.name);
  private redis: Redis | null = null;

  constructor(@Optional() private readonly config?: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const conn = this.config
      ? redisConnectionOptions(this.config)
      : { host: 'localhost', port: 6379 };
    try {
      this.redis = new Redis({
        ...conn,
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 3000,
        retryStrategy: () => null,
      });
      this.redis.on('error', () => undefined);
      await this.redis.connect();
    } catch {
      this.redis = null;
      this.logger.warn('Redis unavailable: standings reads fall back to PostgreSQL');
    }
  }

  onModuleDestroy(): void {
    this.redis?.disconnect();
  }

  cacheKey(stageId: string): string {
    return `${STANDINGS_CACHE_PREFIX}${stageId}`;
  }

  private versionKey(stageId: string): string {
    return `${STANDINGS_CACHE_VERSION_PREFIX}${stageId}`;
  }

  /** Current read-model version; 0 for a fresh stage or Redis outage. */
  async version(stageId: string): Promise<number> {
    if (!this.redis) return 0;
    try {
      return Number(await this.redis.get(this.versionKey(stageId))) || 0;
    } catch {
      return 0;
    }
  }

  /**
   * Reads the cached read model together with the version used to write it.
   * A caller that started before a recalculation uses that version to avoid
   * re-populating the cache with stale data afterwards.
   */
  async getSnapshot<T>(stageId: string): Promise<StandingsCacheSnapshot<T> | null> {
    if (!this.redis) return null;
    try {
      const cached = await this.redis.get(this.cacheKey(stageId));
      if (!cached) return null;
      const parsed = JSON.parse(cached);
      if (!Array.isArray(parsed)) return null;
      return { standings: parsed as T[], version: await this.version(stageId) };
    } catch {
      return null;
    }
  }

  /** Returns the cached read model, or null on miss/Redis failure. */
  async get<T>(stageId: string): Promise<T[] | null> {
    const snapshot = await this.getSnapshot<T>(stageId);
    return snapshot?.standings ?? null;
  }

  /** Writes unconditionally with a bounded TTL. */
  async set<T>(stageId: string, standings: T[]): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.setex(
        this.cacheKey(stageId),
        STANDINGS_CACHE_TTL_SECONDS,
        JSON.stringify(standings),
      );
    } catch {
      // Cache write failures must not fail the read/recalculation path.
    }
  }

  /**
   * Writes only if no invalidation happened since the caller read the
   * snapshot. This prevents a slow query started before a recalculation from
   * restoring stale standings after the fresh data was invalidated.
   */
  async setIfVersion<T>(
    stageId: string,
    standings: T[],
    expectedVersion: number,
  ): Promise<boolean> {
    if (!this.redis) return false;
    try {
      // Atomic compare-and-set: the version check and the cache write must
      // not be separated, or a recalculation could invalidate between them.
      const result = await this.redis.eval(
        `
        local current = tonumber(redis.call('GET', KEYS[2]) or '0')
        if current ~= tonumber(ARGV[1]) then
          return 0
        end
        redis.call('SETEX', KEYS[1], ARGV[2], ARGV[3])
        return 1
        `,
        2,
        this.cacheKey(stageId),
        this.versionKey(stageId),
        String(expectedVersion),
        String(STANDINGS_CACHE_TTL_SECONDS),
        JSON.stringify(standings),
      );
      return Number(result) === 1;
    } catch {
      return false;
    }
  }

  /**
   * Marks all in-flight snapshots as stale and removes the cached read model.
   * The next query repopulates it from PostgreSQL.
   */
  async invalidate(stageId: string): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.incr(this.versionKey(stageId));
      await this.redis.del(this.cacheKey(stageId));
    } catch {
      // The read model will be rebuilt on the next query.
    }
  }
}
