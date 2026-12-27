import { Role } from '@fas/shared';
import { User } from '../entities/user.entity';

export const USER_REPOSITORY = 'USER_REPOSITORY';

export interface PaginatedUsers {
  items: User[];
  total: number;
  page: number;
  limit: number;
}

export interface ListUsersFilter {
  page: number;
  limit: number;
  role?: string;
  email?: string;
}

export interface UserRepository {
  create(cognitoSub: string, email: string, roles: Role[]): Promise<User>;
  findByCognitoSub(cognitoSub: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  findPaginated(filter: ListUsersFilter): Promise<PaginatedUsers>;
  updateRoles(id: string, roles: Role[]): Promise<User>;
  updateCognitoSub(id: string, cognitoSub: string): Promise<void>;
  removeAllRoles(id: string): Promise<void>;
  deleteAccount(id: string): Promise<void>;
  countByRole(roleCode: Role): Promise<number>;
  updateProfile?(
    id: string,
    profile: {
      firstName?: string;
      lastName?: string;
      phone?: string;
      city?: string;
      country?: string;
    },
  ): Promise<void>;
}
