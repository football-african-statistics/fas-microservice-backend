import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CreateMatchEventHandler } from './create-match-event.handler';
import { CreateMatchEventCommand } from '../create-match-event.command';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';
import { MatchEventNotificationPublisher } from '@application/services/match-event-notification.publisher';

describe('CreateMatchEventHandler', () => {
  let handler: CreateMatchEventHandler;
  let repo: any;
  let publisher: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'e-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    publisher = { publishGoal: jest.fn().mockResolvedValue(undefined) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateMatchEventHandler,
        { provide: getRepositoryToken(MatchEventOrmEntity), useValue: repo },
        {
          provide: PlayerStatsDerivationService,
          useValue: { deriveForMatch: jest.fn().mockResolvedValue(undefined) },
        },
        { provide: MatchEventNotificationPublisher, useValue: publisher },
      ],
    }).compile();
    handler = module.get(CreateMatchEventHandler);
  });

  it('persists a match event', async () => {
    const input = { matchId: 'm-1', eventType: 'GOAL', minute: 55, playerId: 'p-1', teamId: 't-1' };
    const res = await handler.execute(new CreateMatchEventCommand(input as any));
    expect(repo.create).toHaveBeenCalledWith(input);
    expect(repo.save).toHaveBeenCalled();
    expect(res.eventType).toBe('GOAL');
  });

  it('publishes a goal notification after persisting a GOAL', async () => {
    const input = { matchId: 'm-1', eventType: 'GOAL', minute: 55, playerId: 'p-1', teamId: 't-1' };
    await handler.execute(new CreateMatchEventCommand(input as any));
    expect(publisher.publishGoal).toHaveBeenCalledWith(
      expect.objectContaining({ matchId: 'm-1', playerId: 'p-1', minute: 55 }),
      'created',
    );
  });

  it('publishes no notification for non-goal events', async () => {
    const input = {
      matchId: 'm-1',
      eventType: 'YELLOW_CARD',
      minute: 55,
      playerId: 'p-1',
      teamId: 't-1',
    };
    await handler.execute(new CreateMatchEventCommand(input as any));
    expect(publisher.publishGoal).not.toHaveBeenCalled();
  });
});
