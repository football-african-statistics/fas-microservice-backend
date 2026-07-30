import { Role } from '@fas/shared';
import { User } from '../entities/user.entity';

export const USER_REPOSITORY = 'USER_REPOSITORY';

export interface UserRepository {
  create(cognitoSub: string, email: string, roles: Role[]): Promise<User>;
  findByCognitoSub(cognitoSub: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  updateRoles(id: string, roles: Role[]): Promise<User>;
  updateProfile?(id: string, profile: { firstName?: string; lastName?: string; phone?: string; city?: string; country?: string }): Promise<void>;
}
