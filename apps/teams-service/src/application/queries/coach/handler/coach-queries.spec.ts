import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetCoachesHandler } from './get-coaches.handler';
import { GetCoachesQuery } from '../get-coaches.query';
import { GetCoachByIdHandler } from './get-coach-by-id.handler';
import { GetCoachByIdQuery } from '../get-coach-by-id.query';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';

describe('Coach query handlers', () => {
  let list: GetCoachesHandler;
  let byId: GetCoachByIdHandler;
  let repo: any;

  beforeEach(async () => {
    repo = { findAndCount: jest.fn().mockResolvedValue([[], 0]), findOne: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetCoachesHandler,
        GetCoachByIdHandler,
        { provide: getRepositoryToken(CoachOrmEntity), useValue: repo },
      ],
    }).compile();
    list = module.get(GetCoachesHandler);
    byId = module.get(GetCoachByIdHandler);
  });

  it('list paginates and returns meta', async () => {
    repo.findAndCount.mockResolvedValue([[{ id: 'co-1' }], 1]);
    const res = await list.execute(Object.assign(new GetCoachesQuery(), { page: 1, limit: 10 }));
    expect(res.items).toHaveLength(1);
    expect(res.meta.total).toBe(1);
  });

  it('list filters by name (first OR last)', async () => {
    await list.execute(Object.assign(new GetCoachesQuery(), { page: 1, limit: 10, name: 'Broos' }));
    const arg = repo.findAndCount.mock.calls[0][0];
    expect(Array.isArray(arg.where)).toBe(true);
  });

  it('get-by-id delegates to findOne with relations', async () => {
    repo.findOne.mockResolvedValue({ id: 'co-1' });
    expect(await byId.execute(new GetCoachByIdQuery('co-1'))).toEqual({ id: 'co-1' });
    expect(repo.findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'co-1' } }));
  });
});
