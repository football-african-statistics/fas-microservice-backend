import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetSubscriptionCategoriesQuery } from '../get-subscription-categories.query';
import { SubscriptionCategoryOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/subscription-category.orm-entity';

@QueryHandler(GetSubscriptionCategoriesQuery)
export class GetSubscriptionCategoriesHandler implements IQueryHandler<GetSubscriptionCategoriesQuery> {
  constructor(
    @InjectRepository(SubscriptionCategoryOrmEntity)
    private readonly repo: Repository<SubscriptionCategoryOrmEntity>,
  ) {}

  async execute(query: GetSubscriptionCategoriesQuery) {
    const { page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { uiSortOrder: 'ASC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
