import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { buildPaginationMeta } from '@fas/shared';
import { GetNewsListQuery } from '../get-news-list.query';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';
import {
  newsListKey,
  NEWS_CACHE_TTL_SECONDS,
} from '@infrastructure/persistence/redis/news-cache.keys';

@QueryHandler(GetNewsListQuery)
export class GetNewsListHandler implements IQueryHandler<GetNewsListQuery> {
  constructor(
    @InjectRepository(NewsOrmEntity)
    private readonly repo: Repository<NewsOrmEntity>,
    private readonly cache: RedisService,
  ) {}

  async execute(query: GetNewsListQuery) {
    const { page, limit, name, category, status } = query;

    // Only the PUBLIC feed (PUBLISHED) is cacheable: it's hit on every page load
    // and identical for all visitors. Editor views (DRAFT/ARCHIVED or unfiltered
    // status) always go straight to the DB so editors see fresh data.
    const cacheable = status === 'PUBLISHED';
    const key = cacheable ? newsListKey({ category, name, page, limit }) : null;

    if (key) {
      const cached = await this.cache.get<{ items: NewsOrmEntity[]; meta: unknown }>(key);
      if (cached) return cached;
    }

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
    const result = { items, meta: buildPaginationMeta(total, page, limit) };

    if (key) {
      await this.cache.set(key, result, NEWS_CACHE_TTL_SECONDS);
    }
    return result;
  }
}
