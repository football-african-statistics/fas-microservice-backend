export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  EDITOR = 'EDITOR',
  VIEWER = 'VIEWER',
}

export class User {
  constructor(
    public readonly id: string,
    public readonly cognitoSub: string,
    public readonly email: string,
    public readonly roles: Role[],
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  hasRole(role: Role): boolean {
    return this.roles.includes(role);
  }

  hasPermission(permission: string): boolean {
    return this.getPermissions().includes(permission);
  }

  getPermissions(): string[] {
    return this.roles.flatMap((role) => ROLE_PERMISSIONS[role] ?? []);
  }
}

export const ROLE_PERMISSIONS: Record<Role, string[]> = {
  [Role.SUPER_ADMIN]: ['*'],
  [Role.ADMIN]: ['users:read', 'users:write', 'content:read', 'content:write', 'content:delete'],
  [Role.EDITOR]: ['content:read', 'content:write'],
  [Role.VIEWER]: ['content:read'],
};
