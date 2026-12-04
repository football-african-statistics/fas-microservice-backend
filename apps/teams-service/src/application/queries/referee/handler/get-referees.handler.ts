import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetRefereesQuery } from '../get-referees.query';
import { RefereeOrmEntity } from '@infrastructure/persistence/postgres/entities/referee.orm-entity';

@QueryHandler(GetRefereesQuery)
export class GetRefereesHandler implements IQueryHandler<GetRefereesQuery> {
  constructor(
    @InjectRepository(RefereeOrmEntity)
    private readonly repo: Repository<RefereeOrmEntity>,
  ) {}

  async execute(query: GetRefereesQuery) {
    const { page, limit, name, federationId, nationality } = query;

    const base: Record<string, unknown> = {};
    if (federationId) base.federationId = federationId;
    if (nationality) base.nationality = nationality;

    const where = name
      ? [
          { ...base, lastName: ILike(`%${name}%`) },
          { ...base, firstName: ILike(`%${name}%`) },
        ]
      : Object.keys(base).length
        ? base
        : undefined;

    const [items, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      order: { lastName: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
