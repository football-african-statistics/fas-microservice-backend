import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { GetNationalTeamSquadHandler } from './get-national-team-squad.handler';
import { GetNationalTeamSquadQuery } from '../get-national-team-squad.query';
import { TeamOrmEntity } from '@infrastructure/persistence/postgres/entities/team.orm-entity';
import { PlayerOrmEntity } from '@infrastructure/persistence/postgres/entities/player.orm-entity';
import { PlayerInternationalCapOrmEntity } from '@infrastructure/persistence/postgres/entities/player-international-cap.orm-entity';
import { PlayerAchievementOrmEntity } from '@infrastructure/persistence/postgres/entities/player-achievement.orm-entity';
import { CoachOrmEntity } from '@infrastructure/persistence/postgres/entities/coach.orm-entity';

describe('GetNationalTeamSquadHandler', () => {
  let handler: GetNationalTeamSquadHandler;
  let teamRepo: any;
  let playerRepo: any;
  let capRepo: any;
  let achievementRepo: any;
  let coachRepo: any;

  beforeEach(async () => {
    teamRepo = { findOne: jest.fn() };
    playerRepo = { find: jest.fn().mockResolvedValue([]) };
    capRepo = { find: jest.fn().mockResolvedValue([]) };
    achievementRepo = { find: jest.fn().mockResolvedValue([]) };
    coachRepo = { findOne: jest.fn().mockResolvedValue(null) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetNationalTeamSquadHandler,
        { provide: getRepositoryToken(TeamOrmEntity), useValue: teamRepo },
        { provide: getRepositoryToken(PlayerOrmEntity), useValue: playerRepo },
        { provide: getRepositoryToken(PlayerInternationalCapOrmEntity), useValue: capRepo },
        { provide: getRepositoryToken(PlayerAchievementOrmEntity), useValue: achievementRepo },
        { provide: getRepositoryToken(CoachOrmEntity), useValue: coachRepo },
      ],
    }).compile();

    handler = module.get(GetNationalTeamSquadHandler);
  });

  it('throws NotFound when the team does not exist', async () => {
    teamRepo.findOne.mockResolvedValue(null);
    await expect(handler.execute(new GetNationalTeamSquadQuery('t-1'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws BadRequest when the team is not a national team', async () => {
    teamRepo.findOne.mockResolvedValue({ id: 't-1', isNationalTeam: false });
    await expect(handler.execute(new GetNationalTeamSquadQuery('t-1'))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('groups players by position with caps counted and includes coach + AFCON + fifa ranking', async () => {
    teamRepo.findOne.mockResolvedValue({
      id: 't-1',
      name: 'Cameroon',
      isNationalTeam: true,
      fifaRanking: 42,
    });
    // caps: p1 has 2 caps, p2 has 1
    capRepo.find.mockResolvedValue([
      { playerId: 'p1', teamId: 't-1' },
      { playerId: 'p1', teamId: 't-1' },
      { playerId: 'p2', teamId: 't-1' },
    ]);
    playerRepo.find.mockResolvedValue([
      {
        id: 'p1',
        firstName: 'A',
        lastName: 'One',
        position: 'GOALKEEPER',
        shirtNumber: 1,
        teamId: 'club-1',
        marketValue: 1000,
        isCaptain: true,
      },
      {
        id: 'p2',
        firstName: 'B',
        lastName: 'Two',
        position: 'FORWARD',
        shirtNumber: 9,
        teamId: 'club-2',
        marketValue: 5000,
        isCaptain: false,
      },
    ]);
    coachRepo.findOne.mockResolvedValue({
      id: 'co-1',
      firstName: 'Coach',
      lastName: 'X',
      nationality: 'CMR',
      assistantName: 'Asst',
    });
    achievementRepo.find.mockResolvedValue([
      { title: 'AFCON 2017 Winner', year: 2017 },
      { title: 'Local Cup', year: 2019 }, // not AFCON -> excluded
    ]);

    const res = await handler.execute(new GetNationalTeamSquadQuery('t-1'));

    expect(res.teamName).toBe('Cameroon');
    expect(res.fifaRanking).toBe(42);
    expect(res.goalkeepers).toHaveLength(1);
    expect(res.forwards).toHaveLength(1);
    expect(res.goalkeepers[0].caps).toBe(2);
    expect(res.goalkeepers[0].isCaptain).toBe(true);
    expect(res.forwards[0].caps).toBe(1);
    expect(res.coach?.name).toBe('Coach X');
    // only the AFCON achievement is kept
    expect(res.afconHistory).toHaveLength(1);
    expect(res.afconHistory[0].title).toContain('AFCON');
  });
});
