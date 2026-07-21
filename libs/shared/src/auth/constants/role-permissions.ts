/**
 * Permission matrix
 * Maps each role to its granted permissions.
 * SUPER_ADMIN has wildcard ('*') access to all operations.
 */
export const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ['*'],
  CLUB_ADMIN: [
    'players:read',
    'players:write',
    'players:contact',
    'teams:read',
    'teams:write',
    'transfers:read',
    'transfers:postulate',
    'standings:read',
    'coaches:read',
    'referees:read',
    'fixtures:read',
    'stadiums:read',
    'kyc:read',
  ],
  REFEREE: [
    'matches:live',
    'matches:upload_sheet',
    'matches:validate_extraction',
    'standings:read',
    'teams:read',
    'coaches:read',
    'referees:read',
    'fixtures:read',
    'stadiums:read',
  ],
  COACH: [
    'standings:read',
    'teams:read',
    'coaches:read',
    'referees:read',
    'fixtures:read',
    'stadiums:read',
    'players:read',
    'stats:read_own',
  ],
  PREMIUM: [
    'standings:read',
    'teams:read',
    'coaches:read',
    'referees:read',
    'fixtures:read',
    'stadiums:read',
    'players:read',
    'players:contact',
    'transfers:read',
    'stats:read_full',
    'subscriptions:read_own',
    'kyc:read_own',
  ],
  PUBLIC: [
    'standings:read',
    'teams:read',
    'fixtures:read',
    'stadiums:read',
  ],
};

export function getPermissionsForRole(role: string): string[] {
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS['PUBLIC'];
}
