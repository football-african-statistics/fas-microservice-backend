import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UpsertPlayerMatchStatisticHandler } from './upsert-player-match-statistic.handler';
import { UpsertPlayerMatchStatisticCommand } from '../upsert-player-match-statistic.command';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';

describe('UpsertPlayerMatchStatisticHandler', () => {
  let handler: UpsertPlayerMatchStatisticHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: 'stat-1', ...data })),
      merge: jest.fn((existing, input) => Object.assign(existing, input)),
      // pg returns numeric as string; simulate to test normalisation
      save: jest.fn((e) =>
        Promise.resolve({ ...e, distanceCoveredKm: String(e.distanceCoveredKm ?? 0) }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpsertPlayerMatchStatisticHandler,
        { provide: getRepositoryToken(PlayerMatchStatisticOrmEntity), useValue: repo },
      ],
    }).compile();

    handler = module.get(UpsertPlayerMatchStatisticHandler);
  });

  const input = {
    matchId: 'm-1',
    playerId: 'p-1',
    teamId: 't-1',
    minutesPlayed: 90,
    goals: 2,
    distanceCoveredKm: 10.5,
  };

  it('creates a new row when none exists for (match, player)', async () => {
    repo.findOne.mockResolvedValue(null);

    const result = await handler.execute(new UpsertPlayerMatchStatisticCommand(input as any));

    expect(repo.findOne).toHaveBeenCalledWith({
      where: { matchId: 'm-1', playerId: 'p-1' },
    });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ goals: 2, minutesPlayed: 90 }),
    );
    expect(repo.merge).not.toHaveBeenCalled();
    // numeric normalised back to number
    expect(result.distanceCoveredKm).toBe(10.5);
    expect(typeof result.distanceCoveredKm).toBe('number');
  });

  it('updates the existing row (idempotent upsert on unique match+player)', async () => {
    const existing = { id: 'stat-1', matchId: 'm-1', playerId: 'p-1', goals: 0, minutesPlayed: 45 };
    repo.findOne.mockResolvedValue(existing);

    const result = await handler.execute(new UpsertPlayerMatchStatisticCommand(input as any));

    expect(repo.merge).toHaveBeenCalledWith(existing, input);
    expect(repo.create).not.toHaveBeenCalled();
    expect(result.id).toBe('stat-1');
    expect(result.goals).toBe(2);
  });
});
