import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { EventBusService, DomainEvent } from '@fas/shared';
import { SportsEventListener } from './sports-event.listener';
import { CreateAutoNewsCommand } from '@application/commands/news/create-auto-news.command';

describe('SportsEventListener', () => {
  let listener: SportsEventListener;
  let commandBus: { execute: jest.Mock };
  let subscriptions: Record<string, (e: DomainEvent) => Promise<void>>;

  beforeEach(async () => {
    subscriptions = {};
    const eventBus = {
      subscribe: jest.fn((type: string, handler: (e: DomainEvent) => Promise<void>) => {
        subscriptions[type] = handler;
      }),
    };
    commandBus = { execute: jest.fn().mockResolvedValue({ id: 'auto-1' }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SportsEventListener,
        { provide: EventBusService, useValue: eventBus },
        { provide: CommandBus, useValue: commandBus },
      ],
    }).compile();

    listener = module.get(SportsEventListener);
    listener.onModuleInit(); // registers the subscriptions
  });

  it('subscribes to match.finished and goal.scored', () => {
    expect(subscriptions['match.finished']).toBeDefined();
    expect(subscriptions['goal.scored']).toBeDefined();
  });

  it('drafts a RESULTS article linked to the match on match.finished', async () => {
    await subscriptions['match.finished']({
      type: 'match.finished',
      source: 'test',
      timestamp: 't',
      payload: {
        matchId: 'm-1',
        homeTeamId: 'h',
        awayTeamId: 'a',
        homeScore: 3,
        awayScore: 1,
      },
    });

    expect(commandBus.execute).toHaveBeenCalledTimes(1);
    const cmd = commandBus.execute.mock.calls[0][0] as CreateAutoNewsCommand;
    expect(cmd).toBeInstanceOf(CreateAutoNewsCommand);
    expect(cmd.data.category).toBe('RESULTS');
    expect(cmd.data.relatedEntityType).toBe('MATCH');
    expect(cmd.data.relatedEntityId).toBe('m-1');
    expect(cmd.data.title).toContain('3-1');
  });

  it('drafts a STATISTICS article linked to the player on goal.scored', async () => {
    await subscriptions['goal.scored']({
      type: 'goal.scored',
      source: 'test',
      timestamp: 't',
      payload: { matchId: 'm-1', teamId: 't-1', playerId: 'p-1', minute: 23 },
    });

    const cmd = commandBus.execute.mock.calls[0][0] as CreateAutoNewsCommand;
    expect(cmd.data.category).toBe('STATISTICS');
    expect(cmd.data.relatedEntityType).toBe('PLAYER');
    expect(cmd.data.relatedEntityId).toBe('p-1');
    expect(cmd.data.title).toContain('23');
  });

  it('ignores goals without a known scorer (no playerId)', async () => {
    await subscriptions['goal.scored']({
      type: 'goal.scored',
      source: 'test',
      timestamp: 't',
      payload: { matchId: 'm-1', teamId: 't-1', minute: 10 },
    });
    expect(commandBus.execute).not.toHaveBeenCalled();
  });

  it('never throws if the command bus fails (resilient handler)', async () => {
    commandBus.execute.mockRejectedValue(new Error('boom'));
    await expect(
      subscriptions['match.finished']({
        type: 'match.finished',
        source: 'test',
        timestamp: 't',
        payload: { matchId: 'm-1', homeTeamId: 'h', awayTeamId: 'a', homeScore: 0, awayScore: 0 },
      }),
    ).resolves.toBeUndefined();
  });
});
