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
    const { page, limit, name } = query;

    const where = name
      ? [{ lastName: ILike(`%${name}%`) }, { firstName: ILike(`%${name}%`) }]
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
