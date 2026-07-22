/**
 * Permission matrix aligned with FAS_Roles_Permisos_V0.1.xlsx
 * Convention: module:action (create, read, update, delete)
 * Used as static fallback when Redis is unavailable.
 */
export const ROLE_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ['*'],
  CLUB_ADMIN: [
    'standings:read', 'fixtures:read',
    'teams:read', 'teams:create', 'teams:update',
    'players:read', 'players:create', 'players:update', 'players:contact',
    'coaches:read', 'referees:read', 'stadiums:read',
    'transfers:read', 'transfers:create',
    'matches:read',
    'kyc:read',
  ],
  REFEREE: [
    'standings:read', 'fixtures:read',
    'teams:read', 'coaches:read', 'referees:read', 'stadiums:read',
    'matches:read', 'matches:create', 'matches:update',
    'matches:upload_sheet', 'matches:validate_extraction',
  ],
  COACH: [
    'standings:read', 'fixtures:read',
    'teams:read', 'players:read', 'coaches:read', 'referees:read', 'stadiums:read',
    'matches:read',
    'stats:read_own',
  ],
  PREMIUM: [
    'standings:read', 'fixtures:read',
    'teams:read', 'players:read', 'players:contact',
    'coaches:read', 'referees:read', 'stadiums:read',
    'transfers:read', 'matches:read',
    'stats:read',
    'subscriptions:read_own', 'kyc:read_own',
  ],
  PUBLIC: [
    'standings:read', 'fixtures:read',
    'teams:read', 'stadiums:read',
    'matches:read',
  ],
};

export function getPermissionsForRole(role: string): string[] {
  return ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS['PUBLIC'];
}
