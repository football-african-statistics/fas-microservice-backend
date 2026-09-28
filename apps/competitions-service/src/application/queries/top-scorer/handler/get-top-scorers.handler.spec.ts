import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetTopScorersHandler } from './get-top-scorers.handler';
import { GetTopScorersQuery } from '../get-top-scorers.query';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';

describe('GetTopScorersHandler', () => {
  let handler: GetTopScorersHandler;
  let eventRepo: any;
  let fixtureRepo: any;
  let matchRepo: any;
  let qb: any;

  beforeEach(async () => {
    qb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      addGroupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getRawMany: jest.fn(),
    };
    eventRepo = { createQueryBuilder: jest.fn(() => qb) };
    fixtureRepo = { find: jest.fn() };
    matchRepo = { find: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetTopScorersHandler,
        { provide: getRepositoryToken(MatchEventOrmEntity), useValue: eventRepo },
        { provide: getRepositoryToken(FixtureOrmEntity), useValue: fixtureRepo },
        { provide: getRepositoryToken(MatchOrmEntity), useValue: matchRepo },
      ],
    }).compile();
    handler = module.get(GetTopScorersHandler);
  });

  it('returns empty when the stage has no fixtures', async () => {
    fixtureRepo.find.mockResolvedValue([]);
    expect(await handler.execute(new GetTopScorersQuery('st-1', 20))).toEqual([]);
    expect(eventRepo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('aggregates goals per player with 1-based position and numeric coercion', async () => {
    fixtureRepo.find.mockResolvedValue([{ id: 'f-1' }]);
    matchRepo.find.mockResolvedValue([{ id: 'm-1' }]);
    qb.getRawMany.mockResolvedValue([
      { playerId: 'p1', teamId: 't1', goals: '5' },
      { playerId: 'p2', teamId: 't2', goals: '3' },
    ]);

    const res = await handler.execute(new GetTopScorersQuery('st-1', 20));

    expect(res).toEqual([
      { position: 1, playerId: 'p1', teamId: 't1', goals: 5 },
      { position: 2, playerId: 'p2', teamId: 't2', goals: 3 },
    ]);
  });
});
