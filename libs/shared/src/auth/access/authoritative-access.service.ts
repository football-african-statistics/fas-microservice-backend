import { Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { redisConnectionOptions } from '../../redis/redis-connection';
import { UserAccess } from './user-access.interface';

export const USER_ACCESS_PREFIX = 'rbac:user_access:';

/**
 * Read-only access to the authorization snapshots written by auth-service.
 * It is used by guards that do not have role metadata (JwtAuthGuard) and by
 * WebSocket authentication. Missing Redis, missing snapshot, a newer version
 * epoch or a revocation tombstone all mean NO authoritative access.
 */
@Injectable()
export class AuthoritativeAccessService implements OnModuleInit {
  private redis: Redis | null = null;

  constructor(@Optional() private readonly config?: ConfigService) {}

  async onModuleInit() {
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
    }
  }

  async getAccess(cognitoSub?: string): Promise<UserAccess | null> {
    if (!this.redis || !cognitoSub) return null;
    try {
      const [cached, version, tombstone] = await Promise.all([
        this.redis.get(`${USER_ACCESS_PREFIX}${cognitoSub}`),
        this.redis.get(`${USER_ACCESS_PREFIX}version:${cognitoSub}`),
        this.redis.get(`${USER_ACCESS_PREFIX}revoked:${cognitoSub}`),
      ]);
      if (tombstone || !cached) return null;
      const access = JSON.parse(cached) as UserAccess;
      if (version && Number(version) !== (access.version ?? 0)) return null;
      if (!access.version && !version) {
        const updatedAt = Date.parse(access.updatedAt ?? '');
        if (!Number.isFinite(updatedAt) || Date.now() - updatedAt > 300_000) return null;
      }
      return access;
    } catch {
      return null;
    }
  }

  async isUsable(cognitoSub?: string): Promise<boolean> {
    const access = await this.getAccess(cognitoSub);
    return Boolean(access && !access.suspended);
  }
}
