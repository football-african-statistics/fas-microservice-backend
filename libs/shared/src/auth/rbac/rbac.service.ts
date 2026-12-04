import { Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { ROLE_PERMISSIONS } from '../constants/role-permissions';
import { redisConnectionOptions } from '../../redis/redis-connection';

const CACHE_PREFIX = 'rbac:role_permissions:';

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
