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
  /** Monotonic authorization epoch used to invalidate stale snapshots. */
  version?: number;
  userId: string;
  cognitoSub: string;
  roles: string[];
  scopes: UserScopeAssignment[];
  /** Persistent account state: suspended users lose all privileged access. */
  suspended?: boolean;
  updatedAt: string;
}

export const EDITORIAL_ROLE_SET = new Set<string>(EDITORIAL_ROLES);

export function isEditorialRole(role?: string): role is EditorialRole {
  return Boolean(role && EDITORIAL_ROLE_SET.has(role));
}
