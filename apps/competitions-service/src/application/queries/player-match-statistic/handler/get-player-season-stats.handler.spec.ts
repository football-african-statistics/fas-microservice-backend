import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetPlayerSeasonStatsHandler } from './get-player-season-stats.handler';
import { GetPlayerSeasonStatsQuery } from '../get-player-season-stats.query';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';

describe('GetPlayerSeasonStatsHandler', () => {
  let handler: GetPlayerSeasonStatsHandler;
  let repo: any;
  let qb: any;

  beforeEach(async () => {
    qb = {
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      getRawOne: jest.fn(),
    };
    repo = { createQueryBuilder: jest.fn(() => qb) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPlayerSeasonStatsHandler,
        { provide: getRepositoryToken(PlayerMatchStatisticOrmEntity), useValue: repo },
      ],
    }).compile();

    handler = module.get(GetPlayerSeasonStatsHandler);
  });

  it('sums season totals and rounds averages, coercing numeric strings', async () => {
    qb.getRawOne.mockResolvedValue({
      appearances: '3',
      totalMinutes: '250',
      totalGoals: '4',
      totalAssists: '2',
      totalYellowCards: '1',
      totalRedCards: '0',
      totalShotsOnTarget: '9',
      avgPassesCompleted: '31.6666',
      avgDistanceKm: '10.25',
    });

    const result = await handler.execute(new GetPlayerSeasonStatsQuery('season-1', 'p-1'));

    expect(result).toEqual({
      seasonId: 'season-1',
      playerId: 'p-1',
      appearances: 3,
      totalMinutes: 250,
      totalGoals: 4,
      totalAssists: 2,
      totalYellowCards: 1,
      totalRedCards: 0,
      totalShotsOnTarget: 9,
      avgPassesCompleted: 31.7, // rounded to 1 decimal
      avgDistanceKm: 10.3,
    });
  });

  it('defaults totals to 0 and averages to undefined when the player has no stats', async () => {
    qb.getRawOne.mockResolvedValue({
      appearances: '0',
      totalMinutes: '0',
      totalGoals: '0',
      totalAssists: '0',
      totalYellowCards: '0',
      totalRedCards: '0',
      totalShotsOnTarget: '0',
      avgPassesCompleted: null,
      avgDistanceKm: null,
    });

    const result = await handler.execute(new GetPlayerSeasonStatsQuery('season-1', 'p-1'));

    expect(result.appearances).toBe(0);
    expect(result.totalGoals).toBe(0);
    expect(result.avgPassesCompleted).toBeUndefined();
    expect(result.avgDistanceKm).toBeUndefined();
  });
});
