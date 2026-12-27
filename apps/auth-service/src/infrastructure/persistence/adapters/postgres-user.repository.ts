import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '@domain/entities/user.entity';
import {
  UserRepository,
  ListUsersFilter,
  PaginatedUsers,
} from '@domain/ports/user-repository.interface';
import { UserOrmEntity } from '../postgres/entities/user.orm-entity';
import { RoleOrmEntity } from '../postgres/entities/role.orm-entity';
import { UserRoleOrmEntity } from '../postgres/entities/user-role.orm-entity';
import { Role } from '@fas/shared';

@Injectable()
export class PostgresUserRepository implements UserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repo: Repository<UserOrmEntity>,
    @InjectRepository(RoleOrmEntity)
    private readonly roleRepo: Repository<RoleOrmEntity>,
    @InjectRepository(UserRoleOrmEntity)
    private readonly userRoleRepo: Repository<UserRoleOrmEntity>,
  ) {}

  async create(cognitoSub: string, email: string, roles: Role[]): Promise<User> {
    const entity = this.repo.create({ cognitoSub, email });
    const saved = await this.repo.save(entity);

    // Assign roles in user_roles table
    for (const roleCode of roles) {
      const role = await this.roleRepo.findOne({ where: { code: roleCode } });
      if (role) {
        await this.userRoleRepo.save(
          this.userRoleRepo.create({ userId: saved.id, roleId: role.id }),
        );
      }
    }

    return this.toDomain(saved, roles);
  }

  async findByCognitoSub(cognitoSub: string): Promise<User | null> {
    const entity = await this.repo.findOne({ where: { cognitoSub } });
    if (!entity) return null;
    const roles = await this.getUserRoles(entity.id);
    return this.toDomain(entity, roles);
  }

  async findByEmail(email: string): Promise<User | null> {
    const entity = await this.repo.findOne({ where: { email } });
    if (!entity) return null;
    const roles = await this.getUserRoles(entity.id);
    return this.toDomain(entity, roles);
  }

  async findById(id: string): Promise<User | null> {
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) return null;
    const roles = await this.getUserRoles(entity.id);
    return this.toDomain(entity, roles);
  }

  async findPaginated(filter: ListUsersFilter): Promise<PaginatedUsers> {
    const { page, limit, role, email } = filter;

    const qb = this.repo.createQueryBuilder('u');
    if (email) {
      qb.andWhere('u.email ILIKE :email', { email: `%${email}%` });
    }
    if (role) {
      // Only users that hold the given role (join through user_roles → roles).
      qb.andWhere(
        `EXISTS (
          SELECT 1 FROM user_roles ur
          JOIN roles r ON r.role_id = ur.role_id
          WHERE ur.user_id = u.id AND r.code = :role
        )`,
        { role },
      );
    }

    const [entities, total] = await qb
      .orderBy('u.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    // Attach roles per user (small page size keeps this cheap).
    const items = await Promise.all(
      entities.map(async (e) => this.toDomain(e, await this.getUserRoles(e.id))),
    );

    return { items, total, page, limit };
  }

  async updateRoles(id: string, roles: Role[]): Promise<User> {
    // Sync user_roles table
    await this.userRoleRepo.delete({ userId: id });
    for (const roleCode of roles) {
      const role = await this.roleRepo.findOne({ where: { code: roleCode } });
      if (role) {
        await this.userRoleRepo.save(this.userRoleRepo.create({ userId: id, roleId: role.id }));
      }
    }

    const entity = await this.repo.findOneOrFail({ where: { id } });
    return this.toDomain(entity, roles);
  }

  async updateCognitoSub(id: string, cognitoSub: string): Promise<void> {
    await this.repo.update(id, { cognitoSub });
  }

  async removeAllRoles(id: string): Promise<void> {
    await this.userRoleRepo.delete({ userId: id });
    const publicRole = await this.roleRepo.findOne({ where: { code: Role.PUBLIC } });
    if (publicRole) {
      await this.userRoleRepo.save(this.userRoleRepo.create({ userId: id, roleId: publicRole.id }));
    }
  }

  async deleteAccount(id: string): Promise<void> {
    await this.userRoleRepo.delete({ userId: id });
    await this.repo.delete(id);
  }

  async countByRole(roleCode: Role): Promise<number> {
    return this.userRoleRepo
      .createQueryBuilder('ur')
      .innerJoin('ur.role', 'role')
      .where('role.code = :roleCode', { roleCode })
      .getCount();
  }

  async updateProfile(
    id: string,
    profile: {
      firstName?: string;
      lastName?: string;
      phone?: string;
      city?: string;
      country?: string;
    },
  ): Promise<void> {
    await this.repo.update(id, {
      ...(profile.firstName && { firstName: profile.firstName }),
      ...(profile.lastName && { lastName: profile.lastName }),
      ...(profile.phone && { phone: profile.phone }),
      ...(profile.city && { city: profile.city }),
      ...(profile.country && { country: profile.country }),
    });
  }

  private async getUserRoles(userId: string): Promise<Role[]> {
    const userRoles = await this.userRoleRepo.find({
      where: { userId },
      relations: ['role'],
    });
    return userRoles.map((ur) => ur.role.code as Role);
  }

  private toDomain(entity: UserOrmEntity, roles: Role[]): User {
    return new User(
      entity.id,
      entity.cognitoSub,
      entity.email,
      roles,
      entity.createdAt,
      entity.updatedAt,
    );
  }
}
