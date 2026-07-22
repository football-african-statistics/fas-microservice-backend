import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../../domain/entities/user.entity';
import { UserRepository } from '../../../domain/ports/user-repository.interface';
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
    const entity = this.repo.create({ cognitoSub, email, roles });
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

    return this.toDomain(saved);
  }

  async findByCognitoSub(cognitoSub: string): Promise<User | null> {
    const entity = await this.repo.findOne({ where: { cognitoSub } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const entity = await this.repo.findOne({ where: { email } });
    return entity ? this.toDomain(entity) : null;
  }

  async updateRoles(id: string, roles: Role[]): Promise<User> {
    await this.repo.update(id, { roles });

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
    return this.toDomain(entity);
  }

  private toDomain(entity: UserOrmEntity): User {
    return new User(
      entity.id,
      entity.cognitoSub,
      entity.email,
      entity.roles,
      entity.createdAt,
      entity.updatedAt,
    );
  }
}
