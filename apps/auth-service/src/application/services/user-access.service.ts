import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import Redis from 'ioredis';
import {
  isAccessSnapshotCurrent,
  redisConnectionOptions,
  UserAccess,
  UserScopeAssignment,
} from '@fas/shared';
import { UserOrmEntity } from '@infrastructure/persistence/postgres/entities/user.orm-entity';
import { UserRoleOrmEntity } from '@infrastructure/persistence/postgres/entities/user-role.orm-entity';
import {
  UserScopeOrmEntity,
  UserScopeType,
} from '@infrastructure/persistence/postgres/entities/user-scope.orm-entity';

export const USER_ACCESS_PREFIX = 'rbac:user_access:';
// Access snapshots are refreshed periodically. A finite TTL remains as a
// last-resort expiry for stale entries, but legitimate users must never lose
// access just because a cache entry aged out.
export const USER_ACCESS_TTL_SECONDS = 3600;
const ACCESS_REFRESH_INTERVAL_MS = 10 * 60 * 1000;

@Injectable()
export class UserAccessService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UserAccessService.name);
  private redis: Redis | null = null;
  private refreshTimer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
    @InjectRepository(UserScopeOrmEntity)
    private readonly scopeRepo: Repository<UserScopeOrmEntity>,
    @InjectRepository(UserRoleOrmEntity)
    private readonly userRoleRepo: Repository<UserRoleOrmEntity>,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    try {
      this.redis = new Redis({
        ...redisConnectionOptions(this.config),
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 3000,
        retryStrategy: () => null,
      });
      this.redis.on('error', () => undefined);
      await this.redis.connect();
      await this.refreshAll();
      this.refreshTimer = setInterval(() => void this.refreshAll(), ACCESS_REFRESH_INTERVAL_MS);
      this.refreshTimer.unref?.();
    } catch {
      this.redis = null;
      this.logger.warn('Redis unavailable: privileged authorization will fail closed');
    }
  }

  onModuleDestroy() {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  async refreshAll(): Promise<void> {
    const users = await this.userRepo.find({ select: ['id', 'cognitoSub'] });
    for (const user of users) {
      await this.refreshUser(user.id);
    }
  }

  async refreshUser(userId: string): Promise<UserAccess | null> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) return null;

    const [userRoles, scopes] = await Promise.all([
      this.userRoleRepo.find({ where: { userId }, relations: ['role'] }),
      this.scopeRepo.find({ where: { userId } }),
    ]);
    const access: UserAccess = {
      userId: user.id,
      cognitoSub: user.cognitoSub,
      email: user.email,
      roles: userRoles.map((userRole) => userRole.role.code),
      scopes: scopes.map((scope) => this.toAssignment(scope)),
      suspended: user.isActive === false,
      version: 0,
      updatedAt: new Date().toISOString(),
    };

    if (this.redis) {
      try {
        // Persist the epoch on initial provisioning. Readers fail closed when
        // a versioned snapshot has no epoch marker, so write it before the
        // snapshot; on first read the epoch is 0 and both match.
        const version = await this.redis.set(this.versionKey(user.cognitoSub), '0', 'NX');
        const current = version === 'OK' ? 0 : await this.currentVersion(user.cognitoSub);
        access.version = current;
        const snapshotKey = `${USER_ACCESS_PREFIX}${user.cognitoSub}`;
        await this.redis.setex(snapshotKey, USER_ACCESS_TTL_SECONDS, JSON.stringify(access));
        // If an invalidation bumped the epoch while this refresh was in
        // flight, our DB snapshot may predate the role/scope change. Do not
        // leave it behind: the next refresh will rebuild it from the DB.
        const epochAfterWrite = await this.currentVersion(user.cognitoSub);
        if (epochAfterWrite !== current) {
          await this.redis.del(snapshotKey);
          return null;
        }
        // A successful authoritative refresh supersedes a prior denial.
        await this.redis.del(this.tombstoneKey(user.cognitoSub));
      } catch {
        // Callers must fail closed when the cache cannot be written.
        await this.writeTombstone(user.cognitoSub);
        return null;
      }
    }
    return access;
  }

  async invalidate(userId: string): Promise<void> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) return;

    if (this.redis) {
      // Bump a persistent epoch before deleting the snapshot. If DEL fails,
      // other services can still detect that the cached version is stale.
      try {
        await this.redis.incr(this.versionKey(user.cognitoSub));
        await this.redis.del(`${USER_ACCESS_PREFIX}${user.cognitoSub}`);
      } catch {
        this.logger.error(
          `Cannot invalidate access cache for ${user.cognitoSub}; authorization will fail closed`,
        );
        // Leave a deny tombstone so consumers never trust a stale snapshot.
        await this.writeTombstone(user.cognitoSub);
        return;
      }
    }
    await this.refreshUser(userId);
  }

  private versionKey(cognitoSub: string): string {
    return `${USER_ACCESS_PREFIX}version:${cognitoSub}`;
  }

  private tombstoneKey(cognitoSub: string): string {
    return `${USER_ACCESS_PREFIX}revoked:${cognitoSub}`;
  }

  private async currentVersion(cognitoSub: string): Promise<number> {
    if (!this.redis) return 0;
    try {
      return Number(await this.redis.get(this.versionKey(cognitoSub))) || 0;
    } catch {
      return 0;
    }
  }

  private async writeTombstone(cognitoSub: string): Promise<void> {
    if (!this.redis) return;
    // Persistent deny marker. A successful refresh from the authoritative DB
    // clears it; until then stale snapshots must not come back to life.
    const key = this.tombstoneKey(cognitoSub);
    const written = await this.redis
      .set(key, '1')
      .then(() => true)
      .catch(() => false);
    if (!written) {
      // Last-resort marker when even the tombstone write fails. Readers must
      // also treat a missing/legacy snapshot without a version as stale.
      this.logger.error(`Cannot persist revocation tombstone for ${cognitoSub}`);
    }
  }

  /**
   * Read the cached access snapshot. Fails closed: callers must treat null as
   * "no privileged access" and never fall back to the Cognito role claim.
   */
  async getAccess(cognitoSub: string): Promise<UserAccess | null> {
    if (!this.redis) return null;
    try {
      const [cached, version, tombstone] = await Promise.all([
        this.redis.get(`${USER_ACCESS_PREFIX}${cognitoSub}`),
        this.redis.get(this.versionKey(cognitoSub)),
        this.redis.get(this.tombstoneKey(cognitoSub)),
      ]);
      if (tombstone) return null;
      if (!cached) return null;
      const access = JSON.parse(cached) as UserAccess;
      if (!isAccessSnapshotCurrent(access, version)) return null;
      return access;
    } catch {
      return null;
    }
  }

  /**
   * Authoritative access resolution for security-sensitive operations.
   * Uses the database directly and refreshes the shared cache so a stale or
   * missing cache entry cannot grant/revoke access based on a token claim.
   */
  async resolveAccess(cognitoSub: string): Promise<UserAccess | null> {
    const user = await this.userRepo.findOne({ where: { cognitoSub } });
    if (!user) return null;
    return this.refreshUser(user.id);
  }

  async setActive(userId: string, active: boolean): Promise<void> {
    await this.userRepo.update(userId, { isActive: active });
    await this.invalidate(userId);
  }

  /**
   * Enforces the administrative hierarchy over the target account before a
   * scope mutation. SUPER_ADMIN can manage any account; ADMIN may only manage
   * non-privileged accounts and cannot modify itself.
   */
  async assertCanAdministerUser(actorSub: string, targetUserId: string): Promise<void> {
    const actor = await this.resolveAccess(actorSub);
    const actorRoles = actor?.roles ?? [];
    const isSuperAdmin = actorRoles.includes('SUPER_ADMIN');
    if (!isSuperAdmin && !actorRoles.includes('ADMIN')) {
      throw new Error('Administrator role required');
    }

    const target = await this.userRepo.findOne({ where: { id: targetUserId } });
    if (!target) throw new Error('User not found');
    // The token email is mutable and must not be used as the self-check:
    // compare the authoritative user id resolved from the actor's Cognito sub.
    if (actor?.userId === target.id) {
      throw new Error('Administrators cannot change their own scopes');
    }

    const targetAccess = await this.refreshUser(targetUserId);
    if (!targetAccess || targetAccess.suspended) {
      throw new Error('Target user is not active');
    }
    if (
      !isSuperAdmin &&
      targetAccess.roles.some((role) => ['SUPER_ADMIN', 'ADMIN', 'OPERATOR'].includes(role))
    ) {
      throw new Error('Only SUPER_ADMIN can manage privileged accounts');
    }
  }

  async removeAllScopes(userId: string): Promise<void> {
    await this.scopeRepo.delete({ userId });
  }

  async removeScopesForRole(userId: string, roleCode: string): Promise<void> {
    const scopeType =
      roleCode === 'EDITOR_COUNTRY'
        ? UserScopeType.COUNTRY
        : roleCode === 'EDITOR_LEAGUE'
          ? UserScopeType.LEAGUE
          : null;
    if (!scopeType) return;
    await this.scopeRepo.delete({ userId, scopeType });
  }

  async listScopes(userId: string) {
    return this.scopeRepo.find({ where: { userId }, order: { assignedAt: 'DESC' } });
  }

  async findByCognitoSub(cognitoSub: string): Promise<UserOrmEntity | null> {
    return this.userRepo.findOne({ where: { cognitoSub } });
  }

  /**
   * A user must hold the role that matches the requested scope. This prevents
   * creating orphan scopes that the authorization layer would ignore.
   */
  async assertRoleForScope(userId: string, scopeType: UserScopeType): Promise<void> {
    const roles = await this.userRoleRepo.find({ where: { userId }, relations: ['role'] });
    const required = scopeType === UserScopeType.COUNTRY ? 'EDITOR_COUNTRY' : 'EDITOR_LEAGUE';
    if (!roles.some((userRole) => userRole.role.code === required)) {
      throw new Error(`User must have ${required} before assigning a ${scopeType} scope`);
    }
  }

  async assignScope(input: {
    userId: string;
    scopeType: UserScopeType;
    countryCode?: string;
    competitionId?: string;
    assignedBy: string;
  }) {
    const user = await this.userRepo.findOne({ where: { id: input.userId } });
    if (!user) throw new Error('User not found');
    await this.assertRoleForScope(input.userId, input.scopeType);

    const scope = this.scopeRepo.create({
      userId: input.userId,
      scopeType: input.scopeType,
      countryCode:
        input.scopeType === UserScopeType.COUNTRY ? input.countryCode?.toUpperCase() : undefined,
      competitionId: input.scopeType === UserScopeType.LEAGUE ? input.competitionId : undefined,
      assignedBy: input.assignedBy,
    });
    const saved = await this.scopeRepo.save(scope);
    await this.invalidate(user.id);
    return saved;
  }

  /** Replaces any existing scope of the same kind before assigning the new one. */
  async replaceScope(input: {
    userId: string;
    scopeType: UserScopeType;
    countryCode?: string;
    competitionId?: string;
    assignedBy: string;
  }) {
    await this.scopeRepo.delete({ userId: input.userId, scopeType: input.scopeType });
    return this.assignScope(input);
  }

  async revokeScope(scopeId: string, userId: string): Promise<boolean> {
    const result = await this.scopeRepo.delete({ id: scopeId, userId });
    await this.invalidate(userId);
    return (result.affected ?? 0) > 0;
  }

  private toAssignment(scope: UserScopeOrmEntity): UserScopeAssignment {
    return {
      id: scope.id,
      scopeType: scope.scopeType,
      countryCode: scope.countryCode,
      competitionId: scope.competitionId,
    };
  }
}
