import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CreateNewsHandler } from './create-news.handler';
import { CreateNewsCommand } from '../create-news.command';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';
import { NEWS_LIST_INVALIDATE_PATTERN } from '@infrastructure/persistence/redis/news-cache.keys';

describe('CreateNewsHandler', () => {
  let handler: CreateNewsHandler;
  let repo: any;
  let cache: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'n-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    cache = { invalidatePattern: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateNewsHandler,
        { provide: getRepositoryToken(NewsOrmEntity), useValue: repo },
        { provide: RedisService, useValue: cache },
      ],
    }).compile();

    handler = module.get(CreateNewsHandler);
  });

  it('creates a news article with the input and author', async () => {
    const input = { title: 'Hola', body: 'cuerpo', category: 'GENERAL', status: 'DRAFT' };
    const res = await handler.execute(new CreateNewsCommand(input as any, 'author-sub'));

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ ...input, authorUserId: 'author-sub' }),
    );
    expect(repo.save).toHaveBeenCalled();
    expect(res.title).toBe('Hola');
  });

  it('does NOT stamp publishedAt when created as DRAFT', async () => {
    const input = { title: 'Borrador', body: 'x', status: 'DRAFT' };
    const res = await handler.execute(new CreateNewsCommand(input as any));
    expect(res.publishedAt).toBeUndefined();
  });

  it('stamps publishedAt when created already PUBLISHED', async () => {
    const input = { title: 'Publicada', body: 'x', status: 'PUBLISHED' };
    const res = await handler.execute(new CreateNewsCommand(input as any));
    expect(res.publishedAt).toBeInstanceOf(Date);
  });

  it('invalidates the public feed cache after creating', async () => {
    await handler.execute(new CreateNewsCommand({ title: 't', body: 'b', status: 'DRAFT' } as any));
    expect(cache.invalidatePattern).toHaveBeenCalledWith(NEWS_LIST_INVALIDATE_PATTERN);
  });
});
