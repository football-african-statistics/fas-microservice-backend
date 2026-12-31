import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetAgentsHandler } from './get-agents.handler';
import { GetAgentsQuery } from '../get-agents.query';
import { AgentOrmEntity } from '@infrastructure/persistence/postgres/entities/agent.orm-entity';
import { AgentsCacheService } from '@infrastructure/cache/agents-cache.service';

describe('GetAgentsHandler', () => {
  let handler: GetAgentsHandler;
  const qb = {
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
  };
  const repo = { createQueryBuilder: jest.fn(() => qb) };
  const cache = {
    listKey: jest.fn((p) => `key:${JSON.stringify(p)}`),
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    qb.getManyAndCount.mockResolvedValue([[], 0]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAgentsHandler,
        { provide: getRepositoryToken(AgentOrmEntity), useValue: repo },
        { provide: AgentsCacheService, useValue: cache },
      ],
    }).compile();
    handler = module.get(GetAgentsHandler);
  });

  it('applies country, licence status and name filters with normalised values', async () => {
    await handler.execute(
      Object.assign(new GetAgentsQuery(), {
        page: 1,
        limit: 25,
        countryCode: 'eg',
        licenseStatus: 'licensed',
        nationality: 'ma',
        name: 'Hassan',
      }),
    );

    expect(qb.andWhere).toHaveBeenCalledWith('agent.country_code = :countryCode', {
      countryCode: 'EG',
    });
    expect(qb.andWhere).toHaveBeenCalledWith('agent.license_status = :licenseStatus', {
      licenseStatus: 'LICENSED',
    });
    expect(qb.andWhere).toHaveBeenCalledWith('agent.nationality = :nationality', {
      nationality: 'MA',
    });
    expect(qb.andWhere).toHaveBeenCalledWith(expect.anything());
  });

  it('rejects an unknown licence status', async () => {
    await expect(
      handler.execute(Object.assign(new GetAgentsQuery(), { licenseStatus: 'UNKNOWN' })),
    ).rejects.toThrow(/Invalid agent licence status/);
  });

  it('returns only public fields and caches the page metadata', async () => {
    qb.getManyAndCount.mockResolvedValue([
      [
        {
          id: 'a1',
          name: 'Hassan Ali',
          licenseNumber: 'FIFA-2025-EG-1234',
          licenseStatus: 'LICENSED',
          company: 'Ali Sports',
          nationality: 'EG',
          countryCode: 'EG',
          contactEmail: 'secret@example.com',
          contactPhone: '+201234',
          createdAt: new Date('2026-01-01'),
          updatedAt: new Date('2026-01-02'),
        },
      ],
      1,
    ]);

    const result = await handler.execute(
      Object.assign(new GetAgentsQuery(), { page: 1, limit: 10 }),
    );

    expect(result.items[0]).not.toHaveProperty('contactEmail');
    expect(result.items[0]).not.toHaveProperty('contactPhone');
    expect(result.items[0]).toMatchObject({
      name: 'Hassan Ali',
      company: 'Ali Sports',
      countryCode: 'EG',
    });
    expect(result.meta).toMatchObject({ total: 1, page: 1, limit: 10, totalPages: 1 });
    expect(cache.set).toHaveBeenCalledWith(expect.any(String), result);
  });

  it('serves the listing from Redis without touching PostgreSQL on a cache hit', async () => {
    const cached = { items: [{ id: 'cached' }], meta: { total: 1 } };
    cache.get.mockResolvedValueOnce(cached);

    const result = await handler.execute(
      Object.assign(new GetAgentsQuery(), { page: 1, limit: 10 }),
    );

    expect(result).toBe(cached);
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('caps pagination limits', async () => {
    await handler.execute(Object.assign(new GetAgentsQuery(), { page: 0, limit: 9999 }));
    expect(qb.skip).toHaveBeenCalledWith(0);
    expect(qb.take).toHaveBeenCalledWith(200);
  });
});
