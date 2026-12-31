import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { redisConnectionOptions } from '@fas/shared';

export const AGENTS_CACHE_PREFIX = 'fas:agents:';
export const AGENTS_CACHE_VERSION_KEY = `${AGENTS_CACHE_PREFIX}version`;
export const AGENTS_CACHE_TTL_SECONDS = 600;

export interface AgentListCacheParams {
  page: number;
  limit: number;
  name?: string;
  countryCode?: string;
  licenseStatus?: string;
  nationality?: string;
}

/**
 * Read-through cache for the FP-79 agents directory. The database remains the
 * source of truth; a Redis outage falls back transparently to PostgreSQL.
 */
@Injectable()
export class AgentsCacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AgentsCacheService.name);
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
      this.logger.warn('Redis unavailable: agent directory reads fall back to PostgreSQL');
    }
  }

  onModuleDestroy(): void {
    this.redis?.disconnect();
  }

  /** Stable cache key for one filtered/paginated listing. */
  listKey(params: AgentListCacheParams): string {
    const parts = [
      `p${params.page}`,
      `l${params.limit}`,
      `n${(params.name ?? '').trim().toLowerCase()}`,
      `c${(params.countryCode ?? '').toUpperCase()}`,
      `s${(params.licenseStatus ?? '').toUpperCase()}`,
      `t${(params.nationality ?? '').toUpperCase()}`,
    ];
    return `${AGENTS_CACHE_PREFIX}list:${parts.join('|')}`;
  }

  private async version(): Promise<number> {
    if (!this.redis) return 0;
    try {
      return Number(await this.redis.get(AGENTS_CACHE_VERSION_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.redis) return null;
    try {
      const version = await this.version();
      const cached = await this.redis.get(`${key}:v${version}`);
      if (!cached) return null;
      return JSON.parse(cached) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    if (!this.redis) return;
    try {
      const version = await this.version();
      await this.redis.setex(`${key}:v${version}`, AGENTS_CACHE_TTL_SECONDS, JSON.stringify(value));
    } catch {
      // Cache write failures must not fail the read path.
    }
  }

  /** Invalidates all cached listings by bumping the shared version. */
  async invalidate(): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.incr(AGENTS_CACHE_VERSION_KEY);
    } catch {
      // Next query repopulates from PostgreSQL.
    }
  }
}
