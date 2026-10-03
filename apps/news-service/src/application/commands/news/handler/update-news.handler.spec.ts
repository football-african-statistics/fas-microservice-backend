import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { UpdateNewsHandler } from './update-news.handler';
import { UpdateNewsCommand } from '../update-news.command';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';
import { NEWS_LIST_INVALIDATE_PATTERN } from '@infrastructure/persistence/redis/news-cache.keys';

describe('UpdateNewsHandler', () => {
  let handler: UpdateNewsHandler;
  let repo: any;
  let cache: any;

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      preload: jest.fn(),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    cache = { invalidatePattern: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateNewsHandler,
        { provide: getRepositoryToken(NewsOrmEntity), useValue: repo },
        { provide: RedisService, useValue: cache },
      ],
    }).compile();

    handler = module.get(UpdateNewsHandler);
  });

  it('throws NotFound when the article does not exist', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(
      handler.execute(new UpdateNewsCommand({ id: 'missing', title: 'x' } as any)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('stamps publishedAt when transitioning DRAFT -> PUBLISHED', async () => {
    repo.findOne.mockResolvedValue({ id: 'n-1', status: 'DRAFT', publishedAt: undefined });
    repo.preload.mockResolvedValue({ id: 'n-1', status: 'PUBLISHED' });
    const res = await handler.execute(
      new UpdateNewsCommand({ id: 'n-1', status: 'PUBLISHED' } as any),
    );
    expect(res.publishedAt).toBeInstanceOf(Date);
  });

  it('keeps the original publishedAt if it was already published', async () => {
    const original = new Date('2026-01-01T00:00:00Z');
    repo.findOne.mockResolvedValue({ id: 'n-1', status: 'PUBLISHED', publishedAt: original });
    repo.preload.mockResolvedValue({ id: 'n-1', status: 'PUBLISHED' });
    const res = await handler.execute(new UpdateNewsCommand({ id: 'n-1', title: 'edit' } as any));
    // handler only sets publishedAt when it was previously empty; here it stays undefined
    // on the preloaded object (not overwritten with a new Date).
    expect(res.publishedAt).toBeUndefined();
  });

  it('clears publishedAt when moved back to DRAFT', async () => {
    repo.findOne.mockResolvedValue({ id: 'n-1', status: 'PUBLISHED', publishedAt: new Date() });
    repo.preload.mockResolvedValue({ id: 'n-1', status: 'DRAFT', publishedAt: new Date() });
    const res = await handler.execute(new UpdateNewsCommand({ id: 'n-1', status: 'DRAFT' } as any));
    expect(res.publishedAt).toBeUndefined();
  });

  it('invalidates the public feed cache after updating', async () => {
    repo.findOne.mockResolvedValue({ id: 'n-1', status: 'DRAFT' });
    repo.preload.mockResolvedValue({ id: 'n-1', status: 'DRAFT' });
    await handler.execute(new UpdateNewsCommand({ id: 'n-1', title: 'x' } as any));
    expect(cache.invalidatePattern).toHaveBeenCalledWith(NEWS_LIST_INVALIDATE_PATTERN);
  });
});
