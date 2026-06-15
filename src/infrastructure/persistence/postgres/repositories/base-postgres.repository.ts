import { Repository, ObjectLiteral } from 'typeorm';
import { IRepository } from '@domain/repositories/repository.interface';

/**
 * Base PostgreSQL repository adapter. Extend per entity.
 */
export abstract class BasePostgresRepository<
  DomainEntity,
  OrmEntity extends ObjectLiteral,
> implements IRepository<DomainEntity> {
  constructor(protected readonly ormRepo: Repository<OrmEntity>) {}

  abstract toDomain(orm: OrmEntity): DomainEntity;
  abstract toOrm(domain: DomainEntity): OrmEntity;

  async findById(id: string): Promise<DomainEntity | null> {
    const orm = await this.ormRepo.findOne({ where: { id } as any });
    return orm ? this.toDomain(orm) : null;
  }

  async save(entity: DomainEntity): Promise<DomainEntity> {
    const orm = this.toOrm(entity);
    const saved = await this.ormRepo.save(orm);
    return this.toDomain(saved);
  }

  async delete(id: string): Promise<void> {
    await this.ormRepo.delete(id);
  }
}
