import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetNewsByIdHandler } from './get-news-by-id.handler';
import { GetNewsByIdQuery } from '../get-news-by-id.query';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';

describe('GetNewsByIdHandler', () => {
  let handler: GetNewsByIdHandler;
  let repo: any;

  beforeEach(async () => {
    repo = { findOne: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetNewsByIdHandler,
        { provide: getRepositoryToken(NewsOrmEntity), useValue: repo },
      ],
    }).compile();
    handler = module.get(GetNewsByIdHandler);
  });

  it('delegates to findOne by id', async () => {
    repo.findOne.mockResolvedValue({ id: 'n-1' });
    const res = await handler.execute(new GetNewsByIdQuery('n-1'));
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'n-1' } });
    expect(res).toEqual({ id: 'n-1' });
  });
});
