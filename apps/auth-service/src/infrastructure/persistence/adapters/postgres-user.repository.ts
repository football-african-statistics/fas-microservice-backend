import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '@domain/entities/user.entity';
import { UserRepository } from '@domain/ports/user-repository.interface';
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

  async updateRoles(id: string, roles: Role[]): Promise<User> {
    // Sync user_roles table
    await this.userRoleRepo.delete({ userId: id });
    for (const roleCode of roles) {
      const role = await this.roleRepo.findOne({ where: { code: roleCode } });
      if (role) {
        await this.userRoleRepo.save(
          this.userRoleRepo.create({ userId: id, roleId: role.id }),
        );
      }
    }

    const entity = await this.repo.findOneOrFail({ where: { id } });
    return this.toDomain(entity, roles);
  }

  async updateProfile(id: string, profile: { firstName?: string; lastName?: string; phone?: string; city?: string; country?: string }): Promise<void> {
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
