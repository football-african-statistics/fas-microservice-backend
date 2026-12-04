import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EventBusService } from '@fas/shared';
import { CreateMatchEventHandler } from './create-match-event.handler';
import { CreateMatchEventCommand } from '../create-match-event.command';
import { MatchEventOrmEntity } from '@infrastructure/persistence/postgres/entities/match-event.orm-entity';
import { PlayerStatsDerivationService } from '@application/services/player-stats-derivation.service';

describe('CreateMatchEventHandler', () => {
  let handler: CreateMatchEventHandler;
  let repo: any;
  let eventBus: any;

  beforeEach(async () => {
    repo = {
      create: jest.fn((d) => ({ id: 'e-1', ...d })),
      save: jest.fn((e) => Promise.resolve(e)),
    };
    eventBus = { publish: jest.fn().mockResolvedValue(undefined) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateMatchEventHandler,
        { provide: getRepositoryToken(MatchEventOrmEntity), useValue: repo },
        { provide: EventBusService, useValue: eventBus },
        {
          provide: PlayerStatsDerivationService,
          useValue: { deriveForMatch: jest.fn().mockResolvedValue(undefined) },
        },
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

  it('publishes goal.scored when the event is a GOAL', async () => {
    const input = { matchId: 'm-1', eventType: 'GOAL', minute: 55, playerId: 'p-1', teamId: 't-1' };
    await handler.execute(new CreateMatchEventCommand(input as any));
    expect(eventBus.publish).toHaveBeenCalledWith(
      'goal.scored',
      expect.objectContaining({ matchId: 'm-1', playerId: 'p-1', minute: 55 }),
      'competitions-service',
    );
  });

  it('does NOT publish for non-goal events', async () => {
    const input = {
      matchId: 'm-1',
      eventType: 'YELLOW_CARD',
      minute: 55,
      playerId: 'p-1',
      teamId: 't-1',
    };
    await handler.execute(new CreateMatchEventCommand(input as any));
    expect(eventBus.publish).not.toHaveBeenCalled();
  });
});
