import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { GetStandingsHandler } from '@application/queries/standing/handler/get-standings.handler';
import { GetStandingsQuery } from '@application/queries/standing/get-standings.query';
import { GetCupBracketHandler } from '@application/queries/cup-bracket/handler/get-cup-bracket.handler';
import { GetCupBracketQuery } from '@application/queries/cup-bracket/get-cup-bracket.query';
import { GetTeamMatchStatisticsHandler } from '@application/queries/team-match-statistic/handler/get-team-match-statistics.handler';
import { GetTeamMatchStatisticsQuery } from '@application/queries/team-match-statistic/get-team-match-statistics.query';
import { GetPlayerMatchStatisticsHandler } from '@application/queries/player-match-statistic/handler/get-player-match-statistics.handler';
import { GetPlayerMatchStatisticsQuery } from '@application/queries/player-match-statistic/get-player-match-statistics.query';
import { StandingOrmEntity } from '@infrastructure/persistence/postgres/entities/standing.orm-entity';
import { BracketTieOrmEntity } from '@infrastructure/persistence/postgres/entities/bracket-tie.orm-entity';
import { TeamMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/team-match-statistic.orm-entity';
import { PlayerMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/player-match-statistic.orm-entity';

describe('Read queries: standings / bracket / match stats', () => {
  let standings: GetStandingsHandler;
  let bracket: GetCupBracketHandler;
  let teamStats: GetTeamMatchStatisticsHandler;
  let playerStats: GetPlayerMatchStatisticsHandler;
  let standingRepo: any;
  let tieRepo: any;
  let teamStatRepo: any;
  let playerStatRepo: any;

  beforeEach(async () => {
    standingRepo = { find: jest.fn().mockResolvedValue([]) };
    tieRepo = { find: jest.fn().mockResolvedValue([]) };
    teamStatRepo = { find: jest.fn().mockResolvedValue([]) };
    playerStatRepo = { find: jest.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetStandingsHandler,
        GetCupBracketHandler,
        GetTeamMatchStatisticsHandler,
        GetPlayerMatchStatisticsHandler,
        { provide: getRepositoryToken(StandingOrmEntity), useValue: standingRepo },
        { provide: getRepositoryToken(BracketTieOrmEntity), useValue: tieRepo },
        { provide: getRepositoryToken(TeamMatchStatisticOrmEntity), useValue: teamStatRepo },
        { provide: getRepositoryToken(PlayerMatchStatisticOrmEntity), useValue: playerStatRepo },
      ],
    }).compile();

    standings = module.get(GetStandingsHandler);
    bracket = module.get(GetCupBracketHandler);
    teamStats = module.get(GetTeamMatchStatisticsHandler);
    playerStats = module.get(GetPlayerMatchStatisticsHandler);
  });

  it('standings ordered by points, goal difference, goals for', async () => {
    await standings.execute(new GetStandingsQuery('st-1'));
    expect(standingRepo.find).toHaveBeenCalledWith({
      where: { stageId: 'st-1' },
      order: { points: 'DESC', goalDifference: 'DESC', goalsFor: 'DESC' },
    });
  });

  it('cup bracket ordered by round then position', async () => {
    await bracket.execute(new GetCupBracketQuery('st-1'));
    expect(tieRepo.find).toHaveBeenCalledWith({
      where: { stageId: 'st-1' },
      order: { round: 'ASC', orderInRound: 'ASC' },
    });
  });

  it('team match statistics filtered by match', async () => {
    await teamStats.execute(new GetTeamMatchStatisticsQuery('m-1'));
    expect(teamStatRepo.find).toHaveBeenCalledWith({ where: { matchId: 'm-1' } });
  });

  it('player match statistics coerce distanceCoveredKm to number', async () => {
    playerStatRepo.find.mockResolvedValue([{ playerId: 'p-1', distanceCoveredKm: '9.5' }]);
    const res = await playerStats.execute(new GetPlayerMatchStatisticsQuery('m-1'));
    expect(res[0].distanceCoveredKm).toBe(9.5);
    expect(typeof res[0].distanceCoveredKm).toBe('number');
  });
});
