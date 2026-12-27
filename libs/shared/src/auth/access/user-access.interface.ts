/** Roles that may edit sports/editorial data through the platform. */
export const EDITORIAL_ROLES = ['OPERATOR', 'EDITOR_COUNTRY', 'EDITOR_LEAGUE'] as const;
export type EditorialRole = (typeof EDITORIAL_ROLES)[number];

export interface UserScopeAssignment {
  id: string;
  scopeType: 'COUNTRY' | 'LEAGUE';
  countryCode?: string;
  competitionId?: string;
}

/** Effective authorization data cached by auth-service in Redis. */
export interface UserAccess {
  /**
   * Monotonic authorization epoch used to invalidate stale snapshots.
   * Version 0 is the current format before the first invalidation and must
   * not be confused with a legacy snapshot that has no version at all.
   */
  version?: number;
  userId: string;
  cognitoSub: string;
  /** Account email, included for admin views; not used for authorization. */
  email?: string;
  roles: string[];
  scopes: UserScopeAssignment[];
  /** Persistent account state: suspended users lose all privileged access. */
  suspended?: boolean;
  updatedAt: string;
}

/** Max age accepted for pre-versioning snapshots (migration compatibility). */
export const LEGACY_ACCESS_MAX_AGE_MS = 300_000;

/**
 * Validates a cached access snapshot against the persistent epoch.
 *
 * - A present epoch is authoritative: the snapshot version must match it.
 * - Version 0 snapshots are valid without an epoch key (the normal state
 *   before the first invalidation). Treating `version: 0` as legacy made
 *   legitimate editors lose access after only five minutes.
 * - Unversioned snapshots are legacy and only accepted while fresh.
 * - A versioned snapshot with a missing epoch fails closed because Redis may
 *   have lost the invalidation marker.
 */
export function isAccessSnapshotCurrent(
  access: Pick<UserAccess, 'version' | 'updatedAt'>,
  epochValue: string | null | undefined,
  now = Date.now(),
): boolean {
  const hasEpoch = epochValue !== null && epochValue !== undefined && epochValue !== '';
  if (hasEpoch) {
    const epoch = Number(epochValue);
    if (!Number.isInteger(epoch) || epoch < 0) return false;
    return access.version === epoch;
  }

  if (access.version !== undefined) return access.version === 0;

  const updatedAt = Date.parse(access.updatedAt ?? '');
  return Number.isFinite(updatedAt) && now - updatedAt <= LEGACY_ACCESS_MAX_AGE_MS;
}

export const EDITORIAL_ROLE_SET = new Set<string>(EDITORIAL_ROLES);

export function isEditorialRole(role?: string): role is EditorialRole {
  return Boolean(role && EDITORIAL_ROLE_SET.has(role));
}
