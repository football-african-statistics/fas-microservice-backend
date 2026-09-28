import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetTopMinutesHandler } from './get-top-minutes.handler';
import { GetTopMinutesQuery } from '../get-top-minutes.query';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';

describe('GetTopMinutesHandler', () => {
  let handler: GetTopMinutesHandler;
  let statRepo: any;
  let fixtureRepo: any;
  let matchRepo: any;
  let qb: any;

  beforeEach(async () => {
    qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      addGroupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getRawMany: jest.fn(),
    };
    statRepo = { createQueryBuilder: jest.fn(() => qb) };
    fixtureRepo = { find: jest.fn() };
    matchRepo = { find: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetTopMinutesHandler,
        { provide: getRepositoryToken(PlayerMatchStatisticOrmEntity), useValue: statRepo },
        { provide: getRepositoryToken(FixtureOrmEntity), useValue: fixtureRepo },
        { provide: getRepositoryToken(MatchOrmEntity), useValue: matchRepo },
      ],
    }).compile();

    handler = module.get(GetTopMinutesHandler);
  });

  it('returns empty when the stage has no fixtures', async () => {
    fixtureRepo.find.mockResolvedValue([]);
    const result = await handler.execute(new GetTopMinutesQuery('stage-1', 20));
    expect(result).toEqual([]);
    expect(statRepo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('returns empty when fixtures have no matches', async () => {
    fixtureRepo.find.mockResolvedValue([{ id: 'f1' }]);
    matchRepo.find.mockResolvedValue([]);
    const result = await handler.execute(new GetTopMinutesQuery('stage-1', 20));
    expect(result).toEqual([]);
  });

  it('aggregates minutes per player with 1-based position and numeric coercion', async () => {
    fixtureRepo.find.mockResolvedValue([{ id: 'f1' }]);
    matchRepo.find.mockResolvedValue([{ id: 'm1' }, { id: 'm2' }]);
    qb.getRawMany.mockResolvedValue([
      { playerId: 'p1', teamId: 't1', minutes: '180', appearances: '2' },
      { playerId: 'p2', teamId: 't1', minutes: '90', appearances: '1' },
    ]);

    const result = await handler.execute(new GetTopMinutesQuery('stage-1', 20));

    expect(result).toEqual([
      { position: 1, playerId: 'p1', teamId: 't1', minutes: 180, appearances: 2 },
      { position: 2, playerId: 'p2', teamId: 't1', minutes: 90, appearances: 1 },
    ]);
    // aggregation runs against player_match_statistic
    expect(statRepo.createQueryBuilder).toHaveBeenCalledWith('s');
    expect(qb.limit).toHaveBeenCalledWith(20);
  });
});
