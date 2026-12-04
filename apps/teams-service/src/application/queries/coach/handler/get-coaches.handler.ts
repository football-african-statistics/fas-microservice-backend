import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetCoachesQuery } from '../get-coaches.query';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';

@QueryHandler(GetCoachesQuery)
export class GetCoachesHandler implements IQueryHandler<GetCoachesQuery> {
  constructor(
    @InjectRepository(CoachOrmEntity)
    private readonly repo: Repository<CoachOrmEntity>,
  ) {}

  async execute(query: GetCoachesQuery) {
    const { page, limit, name, nationality } = query;

    const base: Record<string, unknown> = {};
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
      relations: ['currentTeam', 'history'],
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
