import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UpsertTeamMatchStatisticHandler } from './upsert-team-match-statistic.handler';
import { UpsertTeamMatchStatisticCommand } from '../upsert-team-match-statistic.command';
import { TeamMatchStatisticOrmEntity } from '@infrastructure/persistence/postgres/entities/team-match-statistic.orm-entity';

describe('UpsertTeamMatchStatisticHandler', () => {
  let handler: UpsertTeamMatchStatisticHandler;
  let repo: any;

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      create: jest.fn((d) => ({ id: 'ts-1', ...d })),
      merge: jest.fn((existing, input) => Object.assign(existing, input)),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpsertTeamMatchStatisticHandler,
        { provide: getRepositoryToken(TeamMatchStatisticOrmEntity), useValue: repo },
      ],
    }).compile();
    handler = module.get(UpsertTeamMatchStatisticHandler);
  });

  const input = { matchId: 'm-1', teamId: 't-1', possession: 60, totalShots: 12 };

  it('creates when none exists for (match, team)', async () => {
    repo.findOne.mockResolvedValue(null);
    const res = await handler.execute(new UpsertTeamMatchStatisticCommand(input as any));
    expect(repo.findOne).toHaveBeenCalledWith({ where: { matchId: 'm-1', teamId: 't-1' } });
    expect(repo.create).toHaveBeenCalledWith({ ...input });
    expect(res.possession).toBe(60);
  });

  it('merges into the existing row (idempotent per match+team)', async () => {
    const existing = { id: 'ts-1', matchId: 'm-1', teamId: 't-1', possession: 40 };
    repo.findOne.mockResolvedValue(existing);
    const res = await handler.execute(new UpsertTeamMatchStatisticCommand(input as any));
    expect(repo.merge).toHaveBeenCalledWith(existing, input);
    expect(repo.create).not.toHaveBeenCalled();
    expect(res.possession).toBe(60);
  });
});
