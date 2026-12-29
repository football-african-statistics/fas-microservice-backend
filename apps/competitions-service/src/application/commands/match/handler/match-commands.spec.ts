import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { CreateMatchHandler } from './create-match.handler';
import { DeleteMatchHandler } from './delete-match.handler';
import { CreateMatchCommand } from '../create-match.command';
import { DeleteMatchCommand } from '../delete-match.command';
import { MatchOrmEntity } from '@infrastructure/persistence/postgres/entities/match.orm-entity';
import { FixtureOrmEntity } from '@infrastructure/persistence/postgres/entities/fixture.orm-entity';
import { StandingsService } from '@application/services/standings.service';
import { MatchEventNotificationPublisher } from '@application/services/match-event-notification.publisher';

describe('Match command handlers (create/delete)', () => {
  let create: CreateMatchHandler;
  let del: DeleteMatchHandler;
  let repo: any;
  let fixtureRepo: any;
  let standings: any;
  let goalNotifications: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'm-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
      findOne: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    fixtureRepo = { findOne: jest.fn().mockResolvedValue({ id: 'f-1', stageId: 'st-1' }) };
    standings = { recalculate: jest.fn().mockResolvedValue(undefined) };
    goalNotifications = {
      publishResult: jest.fn().mockResolvedValue(undefined),
      publishGoal: jest.fn().mockResolvedValue(undefined),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateMatchHandler,
        DeleteMatchHandler,
        { provide: getRepositoryToken(MatchOrmEntity), useValue: repo },
        { provide: getRepositoryToken(FixtureOrmEntity), useValue: fixtureRepo },
        { provide: StandingsService, useValue: standings },
        { provide: MatchEventNotificationPublisher, useValue: goalNotifications },
      ],
    }).compile();
    create = module.get(CreateMatchHandler);
    del = module.get(DeleteMatchHandler);
  });

  it('create persists the input', async () => {
    const res = await create.execute(
      new CreateMatchCommand({ fixtureId: 'f-1', homeTeamId: 'h', awayTeamId: 'a' } as any),
    );
    expect(repo.create).toHaveBeenCalledWith({
      fixtureId: 'f-1',
      homeTeamId: 'h',
      awayTeamId: 'a',
    });
    expect(res.id).toBe('m-1');
  });

  it('recalculates the read model when creating an already finished match', async () => {
    const res = await create.execute(
      new CreateMatchCommand({
        fixtureId: 'f-1',
        homeTeamId: 'h',
        awayTeamId: 'a',
        status: 'FINISHED',
        homeScore: 2,
        awayScore: 0,
      } as any),
    );
    expect(res.id).toBe('m-1');
    expect(standings.recalculate).toHaveBeenCalledWith('st-1');
    expect(goalNotifications.publishResult).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'm-1', status: 'FINISHED' }),
      'created',
    );
  });

  it('delete removes and returns true', async () => {
    repo.findOne.mockResolvedValue({ id: 'm-1', status: 'SCHEDULED' });
    expect(await del.execute(new DeleteMatchCommand('m-1'))).toBe(true);
    expect(repo.remove).toHaveBeenCalled();
    expect(standings.recalculate).not.toHaveBeenCalled();
  });

  it('recalculates the read model when a finished result is deleted', async () => {
    repo.findOne.mockResolvedValue({ id: 'm-1', status: 'FINISHED', fixtureId: 'f-1' });
    expect(await del.execute(new DeleteMatchCommand('m-1'))).toBe(true);
    expect(standings.recalculate).toHaveBeenCalledWith('st-1');
    expect(goalNotifications.publishResult).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'm-1', status: 'FINISHED' }),
      'cancelled',
    );
  });

  it('delete throws NotFound when missing', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(del.execute(new DeleteMatchCommand('x'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
