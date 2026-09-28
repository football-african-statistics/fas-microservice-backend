import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetFixturesHandler } from '@application/queries/fixture/handler/get-fixtures.handler';
import { GetFixturesQuery } from '@application/queries/fixture/get-fixtures.query';
import { GetFixtureByIdHandler } from '@application/queries/fixture/handler/get-fixture-by-id.handler';
import { GetFixtureByIdQuery } from '@application/queries/fixture/get-fixture-by-id.query';
import { GetMatchesHandler } from '@application/queries/match/handler/get-matches.handler';
import { GetMatchesQuery } from '@application/queries/match/get-matches.query';
import { GetMatchByIdHandler } from '@application/queries/match/handler/get-match-by-id.handler';
import { GetMatchByIdQuery } from '@application/queries/match/get-match-by-id.query';
import { GetMatchEventsHandler } from '@application/queries/match-event/handler/get-match-events.handler';
import { GetMatchEventsQuery } from '@application/queries/match-event/get-match-events.query';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';

describe('Fixture / Match / MatchEvent query handlers', () => {
  let fixtures: GetFixturesHandler;
  let fixtureById: GetFixtureByIdHandler;
  let matches: GetMatchesHandler;
  let matchById: GetMatchByIdHandler;
  let events: GetMatchEventsHandler;
  let fixtureRepo: any;
  let matchRepo: any;
  let matchQb: any;
  let eventRepo: any;

  beforeEach(async () => {
    fixtureRepo = { findAndCount: jest.fn().mockResolvedValue([[], 0]), findOne: jest.fn() };
    // GetMatchesHandler builds its query via QueryBuilder; provide a chainable
    // mock whose terminal getManyAndCount resolves the rows + count.
    matchQb = {
      innerJoin: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    matchRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(matchQb),
      findOne: jest.fn(),
    };
    eventRepo = { findAndCount: jest.fn().mockResolvedValue([[], 0]), findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetFixturesHandler,
        GetFixtureByIdHandler,
        GetMatchesHandler,
        GetMatchByIdHandler,
        GetMatchEventsHandler,
        { provide: getRepositoryToken(FixtureOrmEntity), useValue: fixtureRepo },
        { provide: getRepositoryToken(MatchOrmEntity), useValue: matchRepo },
        { provide: getRepositoryToken(MatchEventOrmEntity), useValue: eventRepo },
      ],
    }).compile();

    fixtures = module.get(GetFixturesHandler);
    fixtureById = module.get(GetFixtureByIdHandler);
    matches = module.get(GetMatchesHandler);
    matchById = module.get(GetMatchByIdHandler);
    events = module.get(GetMatchEventsHandler);
  });

  it('lists fixtures ordered by matchday', async () => {
    fixtureRepo.findAndCount.mockResolvedValue([[{ id: 'f-1' }], 1]);
    const res = await fixtures.execute(
      Object.assign(new GetFixturesQuery(), { page: 1, limit: 10 }),
    );
    expect(fixtureRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ order: { matchdayNumber: 'ASC' } }),
    );
    expect(res.meta.total).toBe(1);
  });

  it('gets a fixture by id', async () => {
    fixtureRepo.findOne.mockResolvedValue({ id: 'f-1' });
    expect(await fixtureById.execute(new GetFixtureByIdQuery('f-1'))).toEqual({ id: 'f-1' });
  });

  it('lists matches ordered by createdAt desc', async () => {
    await matches.execute(Object.assign(new GetMatchesQuery(), { page: 1, limit: 10 }));
    expect(matchRepo.createQueryBuilder).toHaveBeenCalledWith('m');
    expect(matchQb.orderBy).toHaveBeenCalledWith('m.created_at', 'DESC');
    expect(matchQb.getManyAndCount).toHaveBeenCalled();
    // No filters supplied → no joins or where clauses added.
    expect(matchQb.innerJoin).not.toHaveBeenCalled();
    expect(matchQb.andWhere).not.toHaveBeenCalled();
  });

  it('applies match filters (stage join + team OR + status)', async () => {
    await matches.execute(
      Object.assign(new GetMatchesQuery(), {
        page: 1,
        limit: 10,
        stageId: 's-1',
        teamId: 't-1',
        status: 'FINISHED',
      }),
    );
    // stageId triggers the fixtures join.
    expect(matchQb.innerJoin).toHaveBeenCalledWith('fixtures', 'f', 'f.fixture_id = m.fixture_id');
    expect(matchQb.andWhere).toHaveBeenCalledWith('f.stage_id = :stageId', { stageId: 's-1' });
    expect(matchQb.andWhere).toHaveBeenCalledWith(
      '(m.home_team_id = :teamId OR m.away_team_id = :teamId)',
      { teamId: 't-1' },
    );
    expect(matchQb.andWhere).toHaveBeenCalledWith('m.status = :status', { status: 'FINISHED' });
  });

  it('gets a match by id', async () => {
    matchRepo.findOne.mockResolvedValue({ id: 'm-1' });
    expect(await matchById.execute(new GetMatchByIdQuery('m-1'))).toEqual({ id: 'm-1' });
  });

  it('lists match events ordered by minute', async () => {
    await events.execute(Object.assign(new GetMatchEventsQuery(), { page: 1, limit: 10 }));
    expect(eventRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ order: { minute: 'ASC' } }),
    );
  });
});
