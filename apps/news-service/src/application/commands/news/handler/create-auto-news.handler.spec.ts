import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CreateAutoNewsHandler } from './create-auto-news.handler';
import { CreateAutoNewsCommand } from '../create-auto-news.command';
import { NewsOrmEntity } from '@infrastructure/persistence/postgres/entities/news.orm-entity';

describe('CreateAutoNewsHandler', () => {
  let handler: CreateAutoNewsHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((d) => ({ id: 'auto-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateAutoNewsHandler,
        { provide: getRepositoryToken(NewsOrmEntity), useValue: repo },
      ],
    }).compile();
    handler = module.get(CreateAutoNewsHandler);
  });

  it('always creates auto-news as DRAFT', async () => {
    const res = await handler.execute(
      new CreateAutoNewsCommand({
        title: 'Final del partido: 2-1',
        body: 'cuerpo',
        category: 'RESULTS',
        relatedEntityType: 'MATCH',
        relatedEntityId: 'match-1',
      }),
    );
    expect(repo.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'DRAFT' }));
    expect(res.status).toBe('DRAFT');
  });

  it('de-duplicates: skips creation when an identical DRAFT already exists', async () => {
    const existing = { id: 'auto-x', title: 'Final del partido: 2-1', status: 'DRAFT' };
    repo.findOne.mockResolvedValue(existing);
    const res = await handler.execute(
      new CreateAutoNewsCommand({
        title: 'Final del partido: 2-1',
        body: 'cuerpo',
        category: 'RESULTS',
        relatedEntityType: 'MATCH',
        relatedEntityId: 'match-1',
      }),
    );
    expect(repo.save).not.toHaveBeenCalled();
    expect(res).toBe(existing);
  });

  it('creates when there is no related entity id (no dedup lookup)', async () => {
    await handler.execute(
      new CreateAutoNewsCommand({ title: 'Noticia', body: 'b', category: 'GENERAL' }),
    );
    expect(repo.findOne).not.toHaveBeenCalled();
    expect(repo.save).toHaveBeenCalled();
  });
});
