import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetNewsListQuery } from '../get-news-list.query';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';

@QueryHandler(GetNewsListQuery)
export class GetNewsListHandler implements IQueryHandler<GetNewsListQuery> {
  constructor(
    @InjectRepository(NewsOrmEntity)
    private readonly repo: Repository<NewsOrmEntity>,
  ) {}

  async execute(query: GetNewsListQuery) {
    const { page, limit, name, category, status } = query;

    const base: Record<string, unknown> = {};
    if (category) base.category = category;
    if (status) base.status = status;
    if (name) base.title = ILike(`%${name}%`);

    const where = Object.keys(base).length ? base : undefined;

    const [items, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * limit,
      take: limit,
      // Most recently published first; unpublished (null) fall back to creation.
      order: { publishedAt: 'DESC', createdAt: 'DESC' },
    });
    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}
