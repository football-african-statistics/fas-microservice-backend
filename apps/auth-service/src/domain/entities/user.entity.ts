import { Role } from '@fas/shared';

export { Role };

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
}
