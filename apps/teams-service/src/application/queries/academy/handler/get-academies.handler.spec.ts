import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetAcademiesHandler } from './get-academies.handler';
import { GetAcademiesQuery } from '../get-academies.query';
import { AcademyOrmEntity } from '@infrastructure/persistence/postgres/entities/academy.orm-entity';

describe('GetAcademiesHandler', () => {
  let handler: GetAcademiesHandler;
  const qb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
  };
  const repo = { createQueryBuilder: jest.fn(() => qb) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAcademiesHandler,
        { provide: getRepositoryToken(AcademyOrmEntity), useValue: repo },
      ],
    }).compile();
    handler = module.get(GetAcademiesHandler);
  });

  it('applies country, gender and age filters', async () => {
    const query = Object.assign(new GetAcademiesQuery(), {
      page: 1,
      limit: 25,
      countryCode: 'gh',
      gender: 'male',
      age: 17,
    });

    await handler.execute(query);

    expect(qb.andWhere).toHaveBeenCalledWith('academy.country_code = :countryCode', {
      countryCode: 'GH',
    });
    expect(qb.andWhere).toHaveBeenCalledWith(':age = ANY(academy.age_groups)', { age: 17 });
    expect(qb.andWhere).toHaveBeenCalledWith('academy.gender = :gender', { gender: 'MALE' });
  });

  it('caps pagination and returns ordered results', async () => {
    const query = Object.assign(new GetAcademiesQuery(), { page: 0, limit: 9999 });

    await handler.execute(query);

    expect(qb.skip).toHaveBeenCalledWith(0);
    expect(qb.take).toHaveBeenCalledWith(500);
    expect(qb.orderBy).toHaveBeenCalledWith('academy.name', 'ASC');
  });

  it('returns pagination metadata', async () => {
    qb.getManyAndCount.mockResolvedValue([[{ id: 'a1' }], 1]);
    const query = Object.assign(new GetAcademiesQuery(), { page: 2, limit: 10 });

    const result = await handler.execute(query);

    expect(result.items).toEqual([{ id: 'a1' }]);
    expect(result.meta).toMatchObject({ total: 1, page: 2, limit: 10, totalPages: 1 });
  });
});
