import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { RoleOrmEntity } from '@infrastructure/persistence/postgres/entities/role.orm-entity';
import { UserRoleOrmEntity } from '@infrastructure/persistence/postgres/entities/user-role.orm-entity';
import { PermissionOrmEntity } from '@infrastructure/persistence/postgres/entities/permission.orm-entity';

const CACHE_TTL = 300; // 5 minutes in seconds
const CACHE_PREFIX = 'rbac:role_permissions:';

@Injectable()
export class RbacService implements OnModuleInit {
  private redis: Redis;

  private redisAvailable = false;

  constructor(
    @InjectRepository(RoleOrmEntity)
    private readonly roleRepo: Repository<RoleOrmEntity>,
    @InjectRepository(UserRoleOrmEntity)
    private readonly userRoleRepo: Repository<UserRoleOrmEntity>,
    @InjectRepository(PermissionOrmEntity)
    private readonly permissionsRepository: Repository<PermissionOrmEntity>,
    private readonly config: ConfigService,
  ) {
    this.redis = new Redis({
      host: config.get('redis.host', 'localhost'),
      port: config.get<number>('redis.port', 6379),
      ...(String(config.get('REDIS_TLS', 'false')).toLowerCase() === 'true'
        ? { tls: { rejectUnauthorized: false } }
        : {}),
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
    });
    // Never let an unhandled Redis 'error' event crash the process. RBAC
    // degrades gracefully to Postgres when the cache is unavailable.
    this.redis.on('error', () => {
      this.redisAvailable = false;
    });
  }

  async onModuleInit() {
    try {
      await this.redis.connect();
      this.redisAvailable = true;
      await this.warmupCache();
    } catch {
      this.redisAvailable = false;
      console.warn('[RbacService] Redis unavailable, serving permissions from Postgres only');
    }
  }

  /**
   * Preload all role permissions into Redis at startup.
   */
  private async warmupCache(): Promise<void> {
    const roles = await this.roleRepo.find({
      where: { isActive: true },
      relations: ['permissions'],
    });

    try {
      for (const role of roles) {
        const permissions = role.permissions.map((p) => p.code);
        await this.redis.setex(
          `${CACHE_PREFIX}${role.code}`,
          CACHE_TTL,
          JSON.stringify(permissions),
        );
      }
      console.log(`[RbacService] Cache warmed: ${roles.length} roles loaded into Redis`);
    } catch {
      this.redisAvailable = false;
      console.warn('[RbacService] Cache warmup skipped: Redis unavailable');
    }
  }

  /**
   * Get permissions for a role code.
   * Checks Redis cache first, falls back to Postgres.
   */
  async getPermissionsForRole(roleCode: string): Promise<string[]> {
    // SUPER_ADMIN always gets wildcard
    if (roleCode === 'SUPER_ADMIN') return ['*'];

    const cacheKey = `${CACHE_PREFIX}${roleCode}`;

    // Try Redis cache (best-effort; fall through to Postgres on any failure)
    if (this.redisAvailable) {
      try {
        const cached = await this.redis.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch {
        this.redisAvailable = false;
      }
    }

    // Cache miss — query Postgres
    const role = await this.roleRepo.findOne({
      where: { code: roleCode, isActive: true },
      relations: ['permissions'],
    });

    if (!role) return [];

    const permissions = role.permissions.map((p) => p.code);

    // Store in Redis with TTL (best-effort)
    if (this.redisAvailable) {
      try {
        await this.redis.setex(cacheKey, CACHE_TTL, JSON.stringify(permissions));
      } catch {
        this.redisAvailable = false;
      }
    }

    return permissions;
  }

  /**
   * Get all role codes assigned to a user.
   */
  async getUserRoles(userId: string): Promise<string[]> {
    const userRoles = await this.userRoleRepo.find({
      where: { userId },
      relations: ['role'],
    });
    return userRoles.map((ur) => ur.role.code);
  }

  /**
   * Get all permissions for a user (union of all role permissions).
   */
  async getUserPermissions(userId: string): Promise<string[]> {
    const roles = await this.getUserRoles(userId);
    const allPermissions = new Set<string>();

    for (const roleCode of roles) {
      const perms = await this.getPermissionsForRole(roleCode);
      perms.forEach((p) => allPermissions.add(p));
    }

    return Array.from(allPermissions);
  }

  /**
   * Get all roles with their permissions (for admin panel / query).
   */
  async getAllRolesWithPermissions() {
    const roles = await this.roleRepo.find({
      where: { isActive: true },
      relations: ['permissions'],
      order: { code: 'ASC' },
    });

    return roles.map((role) => ({
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description,
      permissions: role.permissions.map((p) => p.code),
    }));
  }

  /**
   * Get all active roles (without permissions).
   */
  async getAllRoles() {
    return this.roleRepo.find({
      where: { isActive: true },
      order: { code: 'ASC' },
    });
  }

  /** Resolve an active role by code, or null when it cannot be assigned. */
  async findActiveRole(roleCode: string): Promise<RoleOrmEntity | null> {
    return this.roleRepo.findOne({ where: { code: roleCode, isActive: true } });
  }

  /**
   * Get all permissions in the system.
   */
  async getAllPermissions() {
    return this.permissionsRepository.find({ order: { module: 'ASC', code: 'ASC' } });
  }

  /**
   * Invalidate cache for a role (call after admin edits role_permissions).
   */
  async invalidateRoleCache(roleCode: string): Promise<void> {
    if (!this.redisAvailable) return;
    try {
      await this.redis.del(`${CACHE_PREFIX}${roleCode}`);
    } catch {
      this.redisAvailable = false;
    }
  }

  /**
   * Invalidate all RBAC cache.
   */
  async invalidateAllCache(): Promise<void> {
    if (!this.redisAvailable) return;
    try {
      const keys = await this.redis.keys(`${CACHE_PREFIX}*`);
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } catch {
      this.redisAvailable = false;
    }
  }
}
