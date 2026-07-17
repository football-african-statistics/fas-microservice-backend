import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetUserSubscriptionsQuery } from '../get-user-subscriptions.query';
import { UserSubscriptionOrmEntity } from '../../../../infrastructure/persistence/postgres/entities/user-subscription.orm-entity';

@QueryHandler(GetUserSubscriptionsQuery)
export class GetUserSubscriptionsHandler implements IQueryHandler<GetUserSubscriptionsQuery> {
  constructor(
    @InjectRepository(UserSubscriptionOrmEntity)
    private readonly repo: Repository<UserSubscriptionOrmEntity>,
  ) {}

  async execute(query: GetUserSubscriptionsQuery) {
    const { userId, page, limit } = query;
    const [items, total] = await this.repo.findAndCount({
      where: { userId },
      skip: (page - 1) * limit,
      take: limit,
      relations: ['plan'],
      order: { createdAt: 'DESC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
