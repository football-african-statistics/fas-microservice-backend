import { Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';

/**
 * Thin Redis cache wrapper for news-service.
 *
 * Used to cache the PUBLIC news feed (published articles), which is read very
 * frequently and changes rarely. All operations degrade gracefully: if Redis is
 * unavailable, reads return null (cache miss) and writes are no-ops, so the
 * service keeps working straight from Postgres.
 */
@Injectable()
export class RedisService {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor(private readonly config: ConfigService) {
    this.client = new Redis({
      host: this.config.get('REDIS_HOST', 'localhost'),
      port: this.config.get<number>('REDIS_PORT', 6379),
      lazyConnect: true,
      // Keep the cache strictly best-effort: never let Redis problems surface as
      // unhandled errors or blow up requests. Null disables the max-retries
      // rejection; the offline queue lets commands fail softly (our try/catch).
      maxRetriesPerRequest: null,
      enableOfflineQueue: true,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });
    // Attach the error handler BEFORE connecting so background connection errors
    // (e.g. Redis down) are swallowed and can never crash the process.
    this.client.on('error', () => {
      /* swallow: cache is best-effort, errors must not crash the service */
    });
    this.client.connect().catch(() => {
      this.logger.warn('Redis not available — news cache disabled (serving from DB)');
    });
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await this.client.get(key);
      return data ? (JSON.parse(data) as T) : null;
    } catch {
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      if (ttlSeconds) {
        await this.client.set(key, serialized, 'EX', ttlSeconds);
      } else {
        await this.client.set(key, serialized);
      }
    } catch {
      /* best-effort: ignore cache write failures */
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch {
      /* best-effort */
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(...keys);
      }
    } catch {
      /* best-effort */
    }
  }
}
