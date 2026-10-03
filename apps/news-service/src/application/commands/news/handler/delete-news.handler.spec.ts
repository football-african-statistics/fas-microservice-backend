import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { DeleteNewsHandler } from './delete-news.handler';
import { DeleteNewsCommand } from '../delete-news.command';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';
import { RedisService } from '@infrastructure/persistence/redis/redis.service';
import { NEWS_LIST_INVALIDATE_PATTERN } from '@infrastructure/persistence/redis/news-cache.keys';

describe('DeleteNewsHandler', () => {
  let handler: DeleteNewsHandler;
  let repo: any;
  let cache: any;

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    cache = { invalidatePattern: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteNewsHandler,
        { provide: getRepositoryToken(NewsOrmEntity), useValue: repo },
        { provide: RedisService, useValue: cache },
      ],
    }).compile();

    handler = module.get(DeleteNewsHandler);
  });

  it('throws NotFound when the article does not exist', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(handler.execute(new DeleteNewsCommand('missing'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('removes the article and returns true', async () => {
    const entity = { id: 'n-1' };
    repo.findOne.mockResolvedValue(entity);
    const res = await handler.execute(new DeleteNewsCommand('n-1'));
    expect(repo.remove).toHaveBeenCalledWith(entity);
    expect(res).toBe(true);
  });

  it('invalidates the public feed cache after deleting', async () => {
    repo.findOne.mockResolvedValue({ id: 'n-1' });
    await handler.execute(new DeleteNewsCommand('n-1'));
    expect(cache.invalidatePattern).toHaveBeenCalledWith(NEWS_LIST_INVALIDATE_PATTERN);
  });
});
