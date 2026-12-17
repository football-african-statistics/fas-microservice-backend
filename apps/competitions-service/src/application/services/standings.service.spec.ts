import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { StandingsService } from './standings.service';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { StandingOrmEntity } from '@infrastructure/persistence/postgres/entities/standing.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';
import { STANDINGS_NOTIFIER } from '@domain/ports/standings-notifier.interface';
import { StandingsCacheService } from '@infrastructure/cache/standings-cache.service';

describe('StandingsService.recalculate', () => {
  let service: StandingsService;
  let matchRepo: any;
  let standingRepo: any;
  let fixtureRepo: any;
  let stageRepo: any;
  let notifier: any;
  let standingsCache: any;
  let savedByTeam: Map<string, any>;

  beforeEach(async () => {
    savedByTeam = new Map();
    fixtureRepo = { find: jest.fn().mockResolvedValue([{ id: 'f-1' }]) };
    matchRepo = { find: jest.fn() };
    stageRepo = {
      findOne: jest.fn().mockResolvedValue({ id: 'st-1', competitionId: 'c-1' }),
      find: jest.fn().mockResolvedValue([{ id: 'st-1' }, { id: 'st-2' }]),
    };
    notifier = { notifyStandingsUpdated: jest.fn().mockResolvedValue(undefined) };
    standingsCache = { invalidate: jest.fn().mockResolvedValue(undefined) };
    standingRepo = {
      findOne: jest.fn(({ where }) => Promise.resolve(savedByTeam.get(where.teamId) ?? null)),
      create: jest.fn((d) => ({ ...d })),
      save: jest.fn((s) => {
        savedByTeam.set(s.teamId, s);
        return Promise.resolve(s);
      }),
      remove: jest.fn((s) => {
        savedByTeam.delete(s.teamId);
        return Promise.resolve(s);
      }),
      // Every read returns the current persisted snapshot, so `find()` is used
      // both to detect stale rows and to compute final positions.
      find: jest.fn(() =>
        Promise.resolve(
          [...savedByTeam.values()].sort(
            (a, b) =>
              b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor,
          ),
        ),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StandingsService,
        { provide: getRepositoryToken(MatchOrmEntity), useValue: matchRepo },
        { provide: getRepositoryToken(StandingOrmEntity), useValue: standingRepo },
        { provide: getRepositoryToken(FixtureOrmEntity), useValue: fixtureRepo },
        { provide: getRepositoryToken(StageOrmEntity), useValue: stageRepo },
        { provide: STANDINGS_NOTIFIER, useValue: notifier },
        { provide: StandingsCacheService, useValue: standingsCache },
      ],
    }).compile();

    service = module.get(StandingsService);
  });

  it('clears the read model when a stage has no fixtures', async () => {
    fixtureRepo.find.mockResolvedValue([]);
    savedByTeam.set('A', { stageId: 'st-1', teamId: 'A', points: 3 });
    await service.recalculate('st-1');
    expect(matchRepo.find).not.toHaveBeenCalled();
    expect(savedByTeam.size).toBe(0);
    expect(standingsCache.invalidate).toHaveBeenCalledWith('st-1');
  });

  it('computes points (3 win / 1 draw), goal difference and positions', async () => {
    // A beat B 2-0; A drew C 1-1
    matchRepo.find.mockResolvedValue([
      { homeTeamId: 'A', awayTeamId: 'B', homeScore: 2, awayScore: 0 },
      { homeTeamId: 'A', awayTeamId: 'C', homeScore: 1, awayScore: 1 },
    ]);

    await service.recalculate('st-1');

    const a = savedByTeam.get('A');
    const b = savedByTeam.get('B');
    const c = savedByTeam.get('C');

    // A: 1 win + 1 draw = 4 pts, played 2, GF 3, GA 1, GD +2
    expect(a.points).toBe(4);
    expect(a.played).toBe(2);
    expect(a.goalsFor).toBe(3);
    expect(a.goalsAgainst).toBe(1);
    expect(a.goalDifference).toBe(2);
    // B: 1 loss = 0 pts
    expect(b.points).toBe(0);
    expect(b.lost).toBe(1);
    // C: 1 draw = 1 pt
    expect(c.points).toBe(1);
    expect(c.drawn).toBe(1);

    // positions: A first
    expect(a.position).toBe(1);
  });

  it('skips matches with null scores and removes stale rows', async () => {
    savedByTeam.set('A', { stageId: 'st-1', teamId: 'A', points: 3 });
    savedByTeam.set('B', { stageId: 'st-1', teamId: 'B', points: 0 });
    matchRepo.find.mockResolvedValue([
      { homeTeamId: 'A', awayTeamId: 'B', homeScore: null, awayScore: null },
    ]);
    await service.recalculate('st-1');
    expect(savedByTeam.size).toBe(0);
    expect(standingRepo.remove).toHaveBeenCalledTimes(2);
  });

  it('invalidates the read-model cache before publishing the event', async () => {
    matchRepo.find.mockResolvedValue([
      { homeTeamId: 'A', awayTeamId: 'B', homeScore: 1, awayScore: 0 },
    ]);
    const order: string[] = [];
    standingsCache.invalidate.mockImplementation(async () => void order.push('invalidate'));
    notifier.notifyStandingsUpdated.mockImplementation(async () => void order.push('notify'));

    await service.recalculate('st-1');

    expect(order).toEqual(['invalidate', 'notify']);
  });

  it('keeps the persisted read model when the realtime notifier fails', async () => {
    matchRepo.find.mockResolvedValue([
      { homeTeamId: 'A', awayTeamId: 'B', homeScore: 1, awayScore: 0 },
    ]);
    notifier.notifyStandingsUpdated.mockRejectedValue(new Error('websocket down'));

    await expect(service.recalculate('st-1')).resolves.toBeUndefined();
    expect(savedByTeam.get('A')).toMatchObject({ points: 3 });
  });

  it('notifies the standings update when a notifier is present', async () => {
    matchRepo.find.mockResolvedValue([
      { homeTeamId: 'A', awayTeamId: 'B', homeScore: 1, awayScore: 0 },
    ]);
    await service.recalculate('st-1');
    expect(notifier.notifyStandingsUpdated).toHaveBeenCalledWith({
      stageId: 'st-1',
      competitionId: 'c-1',
    });
  });

  describe('recalculateCompetition', () => {
    it('recalculates every stage of the competition and returns the count', async () => {
      // No finished matches needed; we only assert it iterates all stages.
      matchRepo.find.mockResolvedValue([]);
      fixtureRepo.find.mockResolvedValue([{ id: 'f-1' }]);

      const spy = jest.spyOn(service, 'recalculate');
      const count = await service.recalculateCompetition('c-1');

      expect(stageRepo.find).toHaveBeenCalledWith({ where: { competitionId: 'c-1' } });
      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy).toHaveBeenCalledWith('st-1');
      expect(spy).toHaveBeenCalledWith('st-2');
      expect(count).toBe(2);
    });
  });
});
