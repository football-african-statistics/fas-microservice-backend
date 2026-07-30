import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetMySubscriptionQuery } from '../get-my-subscription.query';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';

@QueryHandler(GetMySubscriptionQuery)
export class GetMySubscriptionHandler implements IQueryHandler<GetMySubscriptionQuery> {
  constructor(
    @InjectRepository(UserSubscriptionOrmEntity)
    private readonly repo: Repository<UserSubscriptionOrmEntity>,
  ) {}

  async execute(query: GetMySubscriptionQuery) {
    return this.repo.findOne({
      where: { userId: query.email, status: 'ACTIVE' },
      relations: ['plan', 'plan.category'],
      order: { createdAt: 'DESC' },
    });
  }
}
