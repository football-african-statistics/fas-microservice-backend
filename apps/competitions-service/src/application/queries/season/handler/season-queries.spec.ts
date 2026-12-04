import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetSeasonsHandler } from './get-seasons.handler';
import { GetSeasonsQuery } from '../get-seasons.query';
import { GetSeasonByIdHandler } from './get-season-by-id.handler';
import { GetSeasonByIdQuery } from '../get-season-by-id.query';
import { SeasonOrmEntity } from '@infrastructure/persistence/postgres/entities/season.orm-entity';

describe('Season query handlers', () => {
  let list: GetSeasonsHandler;
  let byId: GetSeasonByIdHandler;
  let repo: any;

  beforeEach(async () => {
    repo = { findAndCount: jest.fn().mockResolvedValue([[], 0]), findOne: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetSeasonsHandler,
        GetSeasonByIdHandler,
        { provide: getRepositoryToken(SeasonOrmEntity), useValue: repo },
      ],
    }).compile();
    list = module.get(GetSeasonsHandler);
    byId = module.get(GetSeasonByIdHandler);
  });

  it('get-by-id delegates to findOne', async () => {
    repo.findOne.mockResolvedValue({ id: 's-1' });
    expect(await byId.execute(new GetSeasonByIdQuery('s-1'))).toEqual({ id: 's-1' });
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 's-1' } });
  });

  it('list paginates with meta', async () => {
    repo.findAndCount.mockResolvedValue([[{ id: 's-1' }], 5]);
    const res = await list.execute(Object.assign(new GetSeasonsQuery(), { page: 2, limit: 10 }));
    expect(repo.findAndCount).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10 }));
    expect(res.meta.total).toBe(5);
    expect(res.meta.page).toBe(2);
  });
});
