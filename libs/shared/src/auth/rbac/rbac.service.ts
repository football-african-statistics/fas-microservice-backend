import { Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { ROLE_PERMISSIONS } from '../constants/role-permissions';
import { UserAccess } from '../access/user-access.interface';
import { redisConnectionOptions } from '../../redis/redis-connection';

const CACHE_PREFIX = 'rbac:role_permissions:';
const USER_ACCESS_PREFIX = 'rbac:user_access:';

/**
 * Lightweight RBAC service for all microservices.
 * Reads permissions from Redis cache (populated by auth-service).
 * Falls back to static ROLE_PERMISSIONS if Redis is unavailable.
 */
@Injectable()
export class RbacService implements OnModuleInit {
  private redis: Redis | null = null;

  constructor(@Optional() private readonly config?: ConfigService) {}

  async onModuleInit() {
    // ConfigService es opcional: sin el, localhost en claro (modo local/tests).
    const conn = this.config
      ? redisConnectionOptions(this.config)
      : { host: 'localhost', port: 6379 };

    try {
      this.redis = new Redis({
        ...conn,
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 3000,
        retryStrategy: () => null, // Don't retry, fallback to static
      });
      await this.redis.connect();
    } catch {
      console.warn('[RbacService] Redis not available, using static permissions fallback');
      this.redis = null;
    }
  }

  /**
   * Resolve permissions for a role.
   * Priority: Redis cache → static fallback (ROLE_PERMISSIONS constant).
   */
  async getPermissionsForRole(roleCode: string): Promise<string[]> {
    // Try Redis
    if (this.redis) {
      try {
        const cached = await this.redis.get(`${CACHE_PREFIX}${roleCode}`);
        if (cached) return JSON.parse(cached);
      } catch {
        // Redis error — fall through to static
      }
    }

    // Fallback to static constant
    return ROLE_PERMISSIONS[roleCode] || ROLE_PERMISSIONS['PUBLIC'] || [];
  }

  /**
   * Resolve the server-cached roles and editorial scopes for a user.
   * Scoped authorization must fail closed: no cache entry means no access.
   */
  async getUserAccess(cognitoSub: string): Promise<UserAccess | null> {
    if (!this.redis) return null;
    try {
      const [cached, version, tombstone] = await Promise.all([
        this.redis.get(`${USER_ACCESS_PREFIX}${cognitoSub}`),
        this.redis.get(`${USER_ACCESS_PREFIX}version:${cognitoSub}`),
        this.redis.get(`${USER_ACCESS_PREFIX}revoked:${cognitoSub}`),
      ]);
      if (tombstone || !cached) return null;
      const access = JSON.parse(cached) as UserAccess;
      if (version && Number(version) !== (access.version ?? 0)) return null;
      // Snapshots written before the version/tombstone epoch existed must not
      // be trusted forever; they are only accepted until their short TTL.
      if (!access.version && !version) {
        const updatedAt = Date.parse(access.updatedAt ?? '');
        if (!Number.isFinite(updatedAt) || Date.now() - updatedAt > 300_000) return null;
      }
      return access;
    } catch {
      return null;
    }
  }

  /**
   * Check if a role has a specific permission.
   * Handles wildcard (*) for SUPER_ADMIN.
   */
  async hasPermission(roleCode: string, permission: string): Promise<boolean> {
    const permissions = await this.getPermissionsForRole(roleCode);
    return permissions.includes('*') || permissions.includes(permission);
  }

  /**
   * Check if a role has ALL of the required permissions.
   */
  async hasAllPermissions(roleCode: string, required: string[]): Promise<boolean> {
    const permissions = await this.getPermissionsForRole(roleCode);
    if (permissions.includes('*')) return true;
    return required.every((perm) => permissions.includes(perm));
  }
}
