import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull, Not } from 'typeorm';
import { GetCompetitionsHandler } from './get-competitions.handler';
import { GetCompetitionsQuery } from '../get-competitions.query';
import { GetCompetitionByIdHandler } from './get-competition-by-id.handler';
import { GetCompetitionByIdQuery } from '../get-competition-by-id.query';
import { CompetitionOrmEntity } from '@infrastructure/persistence/postgres/entities/competition.orm-entity';

describe('Competition query handlers', () => {
  let list: GetCompetitionsHandler;
  let byId: GetCompetitionByIdHandler;
  let repo: any;

  beforeEach(async () => {
    repo = { findAndCount: jest.fn().mockResolvedValue([[], 0]), findOne: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetCompetitionsHandler,
        GetCompetitionByIdHandler,
        { provide: getRepositoryToken(CompetitionOrmEntity), useValue: repo },
      ],
    }).compile();
    list = module.get(GetCompetitionsHandler);
    byId = module.get(GetCompetitionByIdHandler);
  });

  it('get-by-id delegates to findOne', async () => {
    repo.findOne.mockResolvedValue({ id: 'c-1' });
    const res = await byId.execute(new GetCompetitionByIdQuery('c-1'));
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'c-1' } });
    expect(res).toEqual({ id: 'c-1' });
  });

  it('filters international competitions with countryCode IS NULL (FP-72)', async () => {
    const q = Object.assign(new GetCompetitionsQuery(), {
      page: 1,
      limit: 10,
      international: true,
    });
    await list.execute(q);
    const arg = repo.findAndCount.mock.calls[0][0];
    expect(arg.where.countryCode).toEqual(IsNull());
  });

  it('filters national competitions with countryCode IS NOT NULL when international=false', async () => {
    const q = Object.assign(new GetCompetitionsQuery(), {
      page: 1,
      limit: 10,
      international: false,
    });
    await list.execute(q);
    const arg = repo.findAndCount.mock.calls[0][0];
    expect(arg.where.countryCode).toEqual(Not(IsNull()));
  });

  it('an explicit countryCode wins over the international flag', async () => {
    const q = Object.assign(new GetCompetitionsQuery(), {
      page: 1,
      limit: 10,
      international: true,
      countryCode: 'CM',
    });
    await list.execute(q);
    const arg = repo.findAndCount.mock.calls[0][0];
    expect(arg.where.countryCode).toBe('CM');
  });

  it('returns paginated meta', async () => {
    repo.findAndCount.mockResolvedValue([[{ id: 'c-1' }], 1]);
    const q = Object.assign(new GetCompetitionsQuery(), { page: 1, limit: 10 });
    const res = await list.execute(q);
    expect(res.items).toHaveLength(1);
    expect(res.meta.total).toBe(1);
  });
});
