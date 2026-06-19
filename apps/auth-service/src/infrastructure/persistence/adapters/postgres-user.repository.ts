import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../../domain/entities/user.entity';
import { UserRepository } from '../../../domain/ports/user-repository.interface';
import { UserOrmEntity } from '../postgres/entities/user.orm-entity';
import { Role } from '@fas/shared';

@Injectable()
export class PostgresUserRepository implements UserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repo: Repository<UserOrmEntity>,
  ) {}

  async create(cognitoSub: string, email: string, roles: Role[]): Promise<User> {
    const entity = this.repo.create({ cognitoSub, email, roles });
    const saved = await this.repo.save(entity);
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
