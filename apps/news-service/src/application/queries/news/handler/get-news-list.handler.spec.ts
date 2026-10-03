import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ILike } from 'typeorm';
import { GetNewsListHandler } from './get-news-list.handler';
import { GetNewsListQuery } from '../get-news-list.query';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';

describe('GetNewsListHandler', () => {
  let handler: GetNewsListHandler;
  let repo: any;
  let cache: any;

  beforeEach(async () => {
    repo = { findAndCount: jest.fn().mockResolvedValue([[], 0]) };
    cache = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetNewsListHandler,
        { provide: getRepositoryToken(NewsOrmEntity), useValue: repo },
        { provide: RedisService, useValue: cache },
      ],
    }).compile();
    handler = module.get(GetNewsListHandler);
  });

  const q = (over: Partial<GetNewsListQuery>) =>
    Object.assign(new GetNewsListQuery(), { page: 1, limit: 10, ...over });

  it('builds a dynamic where with category, status and title search', async () => {
    await handler.execute(q({ category: 'RESULTS', status: 'PUBLISHED', name: 'gol' }));
    const arg = repo.findAndCount.mock.calls[0][0];
    expect(arg.where.category).toBe('RESULTS');
    expect(arg.where.status).toBe('PUBLISHED');
    expect(arg.where.title).toEqual(ILike('%gol%'));
  });

  it('orders by publishedAt DESC then createdAt DESC', async () => {
    await handler.execute(q({}));
    const arg = repo.findAndCount.mock.calls[0][0];
    expect(arg.order).toEqual({ publishedAt: 'DESC', createdAt: 'DESC' });
  });

  it('returns items + pagination meta', async () => {
    repo.findAndCount.mockResolvedValue([[{ id: 'n-1' }], 1]);
    const res: any = await handler.execute(q({}));
    expect(res.items).toHaveLength(1);
    expect(res.meta.total).toBe(1);
  });

  describe('caching', () => {
    it('caches the PUBLISHED feed on a miss (reads DB, writes cache)', async () => {
      repo.findAndCount.mockResolvedValue([[{ id: 'n-1' }], 1]);
      await handler.execute(q({ status: 'PUBLISHED' }));
      expect(cache.get).toHaveBeenCalled();
      expect(repo.findAndCount).toHaveBeenCalled();
      expect(cache.set).toHaveBeenCalledWith(expect.any(String), expect.any(Object), 60);
    });

    it('returns the cached payload on a hit without touching the DB', async () => {
      const cached = { items: [{ id: 'cached' }], meta: { total: 1 } };
      cache.get.mockResolvedValue(cached);
      const res = await handler.execute(q({ status: 'PUBLISHED' }));
      expect(res).toBe(cached);
      expect(repo.findAndCount).not.toHaveBeenCalled();
    });

    it('does NOT cache editor views (status != PUBLISHED)', async () => {
      await handler.execute(q({ status: 'DRAFT' }));
      expect(cache.get).not.toHaveBeenCalled();
      expect(cache.set).not.toHaveBeenCalled();
      expect(repo.findAndCount).toHaveBeenCalled();
    });

    it('does NOT cache when no status filter is given', async () => {
      await handler.execute(q({}));
      expect(cache.get).not.toHaveBeenCalled();
      expect(cache.set).not.toHaveBeenCalled();
    });
  });
});
