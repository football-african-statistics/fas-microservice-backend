import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetAcademiesQuery } from '../get-academies.query';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';

@QueryHandler(GetAcademiesQuery)
export class GetAcademiesHandler implements IQueryHandler<GetAcademiesQuery> {
  constructor(
    @InjectRepository(AcademyOrmEntity)
    private readonly repo: Repository<AcademyOrmEntity>,
  ) {}

  async execute(query: GetAcademiesQuery) {
    const { name, countryCode, gender, age } = query;
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(500, Math.max(1, Number(query.limit) || 25));
    const qb = this.repo
      .createQueryBuilder('academy')
      .leftJoinAndSelect('academy.seniorTeam', 'seniorTeam')
      .orderBy('academy.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (countryCode) {
      qb.andWhere('academy.country_code = :countryCode', {
        countryCode: countryCode.toUpperCase(),
      });
    }
    if (gender) {
      const normalized = gender.toUpperCase();
      if (!['MALE', 'FEMALE', 'MIXED', 'UNKNOWN'].includes(normalized)) {
        throw new Error(`Invalid academy gender filter: ${gender}`);
      }
      qb.andWhere('academy.gender = :gender', { gender: normalized });
    }
    if (age !== undefined && age !== null) {
      qb.andWhere(':age = ANY(academy.age_groups)', { age: Number(age) });
    }
    if (name) {
      qb.andWhere(
        new Brackets((where) => {
          where
            .where('academy.name ILIKE :name', { name: `%${name}%` })
            .orWhere('academy.city ILIKE :name', { name: `%${name}%` });
        }),
      );
    }

    const [items, total] = await qb.getManyAndCount();
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
