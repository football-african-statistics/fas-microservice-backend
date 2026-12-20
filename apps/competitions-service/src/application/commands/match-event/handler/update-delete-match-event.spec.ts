import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UpdateMatchEventHandler } from './update-match-event.handler';
import { DeleteMatchEventHandler } from './delete-match-event.handler';
import { UpdateMatchEventCommand } from '../update-match-event.command';
import { DeleteMatchEventCommand } from '../delete-match-event.command';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import { MatchEventNotificationPublisher } from '@application/services/match-event-notification.publisher';

describe('match event edits (FP-71)', () => {
  let repo: any;
  let publisher: any;
  let update: UpdateMatchEventHandler;
  let del: DeleteMatchEventHandler;

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      preload: jest.fn(),
      save: jest.fn(async (value) => value),
      remove: jest.fn().mockResolvedValue(undefined),
    };
    publisher = { publishGoal: jest.fn().mockResolvedValue(undefined) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateMatchEventHandler,
        DeleteMatchEventHandler,
        { provide: getRepositoryToken(MatchEventOrmEntity), useValue: repo },
        {
          provide: PlayerStatsDerivationService,
          useValue: { deriveForMatch: jest.fn().mockResolvedValue(undefined) },
        },
        { provide: MatchEventNotificationPublisher, useValue: publisher },
      ],
    }).compile();
    update = module.get(UpdateMatchEventHandler);
    del = module.get(DeleteMatchEventHandler);
  });

  it('updates the notification when a goal is corrected', async () => {
    const existing = {
      id: 'event-1',
      matchId: 'm-1',
      eventType: 'GOAL',
      teamId: 'team-1',
      playerId: 'p-1',
      minute: 55,
    };
    repo.findOne.mockResolvedValue(existing);
    repo.preload.mockResolvedValue({ ...existing, minute: 60 });

    await update.execute(new UpdateMatchEventCommand({ id: 'event-1', minute: 60 } as any));

    expect(publisher.publishGoal).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'event-1', minute: 60 }),
      'corrected',
    );
  });

  it('creates a notification when a non-goal becomes a goal', async () => {
    repo.findOne.mockResolvedValue({ id: 'event-1', eventType: 'YELLOW_CARD' });
    repo.preload.mockResolvedValue({
      id: 'event-1',
      matchId: 'm-1',
      eventType: 'GOAL',
      teamId: 'team-1',
      playerId: 'p-1',
      minute: 55,
    });

    await update.execute(new UpdateMatchEventCommand({ id: 'event-1', eventType: 'GOAL' } as any));

    expect(publisher.publishGoal).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'GOAL' }),
      'created',
    );
  });

  it('cancels the notification when a goal becomes another event type', async () => {
    repo.findOne.mockResolvedValue({ id: 'event-1', eventType: 'GOAL' });
    repo.preload.mockResolvedValue({
      id: 'event-1',
      matchId: 'm-1',
      eventType: 'YELLOW_CARD',
      teamId: 'team-1',
      playerId: 'p-1',
      minute: 55,
    });

    await update.execute(
      new UpdateMatchEventCommand({ id: 'event-1', eventType: 'YELLOW_CARD' } as any),
    );

    expect(publisher.publishGoal).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'GOAL' }),
      'cancelled',
    );
  });

  it('cancels the old match and creates a new notification when a goal is moved', async () => {
    repo.findOne.mockResolvedValue({
      id: 'event-1',
      matchId: 'm-old',
      eventType: 'GOAL',
      teamId: 'team-1',
      playerId: 'p-1',
      minute: 55,
    });
    repo.preload.mockResolvedValue({
      id: 'event-1',
      matchId: 'm-new',
      eventType: 'GOAL',
      teamId: 'team-2',
      playerId: 'p-1',
      minute: 55,
    });

    await update.execute(new UpdateMatchEventCommand({ id: 'event-1', matchId: 'm-new' } as any));

    expect(publisher.publishGoal).toHaveBeenCalledWith(
      expect.objectContaining({ matchId: 'm-old' }),
      'cancelled',
    );
    expect(publisher.publishGoal).toHaveBeenCalledWith(
      expect.objectContaining({ matchId: 'm-new' }),
      'created',
    );
  });

  it('cancels the notification when a goal is deleted', async () => {
    repo.findOne.mockResolvedValue({
      id: 'event-1',
      matchId: 'm-1',
      eventType: 'GOAL',
      teamId: 'team-1',
      playerId: 'p-1',
      minute: 55,
    });
    await del.execute(new DeleteMatchEventCommand('event-1'));
    expect(publisher.publishGoal).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'event-1' }),
      'cancelled',
    );
  });
});
