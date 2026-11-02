import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PlayerStatsDerivationService } from './player-stats-derivation.service';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { MatchLineupOrmEntity } from '@infrastructure/persistence/postgres/entities/match-lineup.orm-entity';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StageOrmEntity } from '@infrastructure/persistence/postgres/entities/stage.orm-entity';

describe('PlayerStatsDerivationService.deriveForMatch', () => {
  let service: PlayerStatsDerivationService;
  let eventRepo: any;
  let lineupRepo: any;
  let statRepo: any;
  let saved: Map<string, any>; // playerId -> stat

  beforeEach(async () => {
    saved = new Map();
    eventRepo = { find: jest.fn() };
    lineupRepo = { find: jest.fn() };
    statRepo = {
      findOne: jest.fn(({ where }) => Promise.resolve(saved.get(where.playerId) ?? null)),
      create: jest.fn((d) => ({ ...d })),
      save: jest.fn((row) => {
        saved.set(row.playerId, row);
        return Promise.resolve(row);
      }),
    };
    const noop = { find: jest.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlayerStatsDerivationService,
        { provide: getRepositoryToken(MatchEventOrmEntity), useValue: eventRepo },
        { provide: getRepositoryToken(MatchLineupOrmEntity), useValue: lineupRepo },
        { provide: getRepositoryToken(PlayerMatchStatisticOrmEntity), useValue: statRepo },
        { provide: getRepositoryToken(MatchOrmEntity), useValue: noop },
        { provide: getRepositoryToken(FixtureOrmEntity), useValue: noop },
        { provide: getRepositoryToken(StageOrmEntity), useValue: noop },
      ],
    }).compile();

    service = module.get(PlayerStatsDerivationService);
  });

  it('counts goals, assists and cards; starter plays 90', async () => {
    lineupRepo.find.mockResolvedValue([
      { playerId: 'P1', teamId: 'T1', role: 'STARTER' },
      { playerId: 'P2', teamId: 'T1', role: 'STARTER' },
    ]);
    eventRepo.find.mockResolvedValue([
      { eventType: 'GOAL', minute: 10, playerId: 'P1', secondaryPlayerId: 'P2', teamId: 'T1' },
      { eventType: 'YELLOW_CARD', minute: 20, playerId: 'P2', teamId: 'T1' },
    ]);

    const n = await service.deriveForMatch('m-1');

    expect(n).toBe(2);
    const p1 = saved.get('P1');
    const p2 = saved.get('P2');
    expect(p1.goals).toBe(1);
    expect(p1.minutesPlayed).toBe(90);
    expect(p2.assists).toBe(1);
    expect(p2.yellowCards).toBe(1);
  });

  it('derives minutes from a substitution (out at 60, in plays 30)', async () => {
    lineupRepo.find.mockResolvedValue([
      { playerId: 'OUT', teamId: 'T1', role: 'STARTER' },
      { playerId: 'IN', teamId: 'T1', role: 'SUBSTITUTE' },
    ]);
    eventRepo.find.mockResolvedValue([
      {
        eventType: 'SUBSTITUTION',
        minute: 60,
        playerId: 'OUT',
        secondaryPlayerId: 'IN',
        teamId: 'T1',
      },
    ]);

    await service.deriveForMatch('m-1');

    expect(saved.get('OUT').minutesPlayed).toBe(60);
    expect(saved.get('IN').minutesPlayed).toBe(30);
  });

  it('is idempotent: re-deriving updates the existing row instead of duplicating', async () => {
    lineupRepo.find.mockResolvedValue([{ playerId: 'P1', teamId: 'T1', role: 'STARTER' }]);
    eventRepo.find.mockResolvedValue([
      { eventType: 'GOAL', minute: 10, playerId: 'P1', teamId: 'T1' },
    ]);

    await service.deriveForMatch('m-1');
    // Second run with an extra goal: the same row must be updated.
    eventRepo.find.mockResolvedValue([
      { eventType: 'GOAL', minute: 10, playerId: 'P1', teamId: 'T1' },
      { eventType: 'GOAL', minute: 70, playerId: 'P1', teamId: 'T1' },
    ]);
    await service.deriveForMatch('m-1');

    expect(saved.size).toBe(1);
    expect(saved.get('P1').goals).toBe(2);
    // create() called once (first run); second run reused findOne result.
    expect(statRepo.create).toHaveBeenCalledTimes(1);
  });

  it('skips lineup players without a resolved playerId', async () => {
    lineupRepo.find.mockResolvedValue([{ playerId: null, teamId: 'T1', role: 'STARTER' }]);
    eventRepo.find.mockResolvedValue([]);
    const n = await service.deriveForMatch('m-1');
    expect(n).toBe(0);
  });
});
