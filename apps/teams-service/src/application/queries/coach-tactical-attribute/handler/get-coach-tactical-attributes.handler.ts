import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetCoachTacticalAttributesQuery } from '../get-coach-tactical-attributes.query';
import { CoachTacticalAttributeOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/coach-tactical-attribute.orm-entity';

@QueryHandler(GetCoachTacticalAttributesQuery)
export class GetCoachTacticalAttributesHandler implements IQueryHandler<GetCoachTacticalAttributesQuery> {
  constructor(
    @InjectRepository(CoachTacticalAttributeOrmEntity)
    private readonly repo: Repository<CoachTacticalAttributeOrmEntity>,
  ) {}

  async execute(query: GetCoachTacticalAttributesQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { displayName: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
