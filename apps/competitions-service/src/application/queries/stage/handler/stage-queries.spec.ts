import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetStagesHandler } from './get-stages.handler';
import { GetStagesQuery } from '../get-stages.query';
import { GetStageByIdHandler } from './get-stage-by-id.handler';
import { GetStageByIdQuery } from '../get-stage-by-id.query';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';

describe('Stage query handlers', () => {
  let list: GetStagesHandler;
  let byId: GetStageByIdHandler;
  let repo: any;

  beforeEach(async () => {
    repo = { findAndCount: jest.fn().mockResolvedValue([[], 0]), findOne: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetStagesHandler,
        GetStageByIdHandler,
        { provide: getRepositoryToken(StageOrmEntity), useValue: repo },
      ],
    }).compile();
    list = module.get(GetStagesHandler);
    byId = module.get(GetStageByIdHandler);
  });

  it('get-by-id delegates to findOne', async () => {
    repo.findOne.mockResolvedValue({ id: 'st-1' });
    expect(await byId.execute(new GetStageByIdQuery('st-1'))).toEqual({ id: 'st-1' });
  });

  it('list orders by sortOrder and paginates', async () => {
    repo.findAndCount.mockResolvedValue([[{ id: 'st-1' }], 3]);
    const res = await list.execute(Object.assign(new GetStagesQuery(), { page: 1, limit: 10 }));
    expect(repo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ order: { sortOrder: 'ASC' } }),
    );
    expect(res.meta.total).toBe(3);
  });
});
