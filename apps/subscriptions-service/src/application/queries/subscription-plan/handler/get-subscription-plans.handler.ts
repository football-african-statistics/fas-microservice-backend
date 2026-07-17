import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetSubscriptionPlansQuery } from '../get-subscription-plans.query';
import { SubscriptionPlanOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';

@QueryHandler(GetSubscriptionPlansQuery)
export class GetSubscriptionPlansHandler implements IQueryHandler<GetSubscriptionPlansQuery> {
  constructor(
    @InjectRepository(SubscriptionPlanOrmEntity)
    private readonly repo: Repository<SubscriptionPlanOrmEntity>,
  ) {}

  async execute(query: GetSubscriptionPlansQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      where: { isActive: true },
      relations: ['category'],
      order: { name: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
