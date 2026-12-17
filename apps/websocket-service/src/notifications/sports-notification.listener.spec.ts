import { SportsNotificationListener } from './sports-notification.listener';
import { NOTIFICATION_EVENTS } from './constants/events';

describe('SportsNotificationListener', () => {
  const subscribers: Record<string, (event: any) => Promise<void>> = {};
  const eventBus = {
    subscribe: jest.fn((type: string, handler: (event: any) => Promise<void>) => {
      subscribers[type] = handler;
    }),
  };
  const fanout = { fanout: jest.fn() };
  const pubSub = { publish: jest.fn().mockResolvedValue(undefined) };
  const listener = () =>
    new SportsNotificationListener(eventBus as any, fanout as any, pubSub as any);

  beforeEach(() => {
    jest.clearAllMocks();
    listener().onModuleInit();
  });

  it('subscribes to goals and final results', () => {
    expect(eventBus.subscribe).toHaveBeenCalledWith('goal.scored', expect.any(Function));
    expect(eventBus.subscribe).toHaveBeenCalledWith('match.finished', expect.any(Function));
  });

  it('normalizes a goal and publishes only to authorized recipients', async () => {
    fanout.fanout.mockResolvedValue(['sub-1', 'sub-2']);
    const service = listener();
    await service.onGoal({
      matchId: 'm-1',
      teamId: 'team-1',
      playerId: 'player-1',
      competitionId: 'comp-1',
      stageId: 'st-1',
      minute: 55,
    });

    expect(fanout.fanout).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'GOAL',
        matchId: 'm-1',
        teamId: 'team-1',
        playerId: 'player-1',
        competitionId: 'comp-1',
      }),
    );
    expect(pubSub.publish).toHaveBeenCalledTimes(2);
    expect(pubSub.publish).toHaveBeenCalledWith(
      NOTIFICATION_EVENTS.userNotification,
      expect.objectContaining({
        myNotification: expect.objectContaining({ recipientSub: 'sub-1' }),
      }),
    );
  });

  it('does not publish when no user matches the event', async () => {
    fanout.fanout.mockResolvedValue([]);
    const service = listener();
    await service.onResult({
      matchId: 'm-1',
      homeTeamId: 'home',
      awayTeamId: 'away',
      homeScore: 2,
      awayScore: 1,
      competitionId: 'comp-1',
    });
    expect(pubSub.publish).not.toHaveBeenCalled();
  });

  it('includes both teams in result target matching', async () => {
    fanout.fanout.mockResolvedValue(['sub-1']);
    const service = listener();
    await service.onResult({
      matchId: 'm-1',
      homeTeamId: 'home',
      awayTeamId: 'away',
      homeScore: 2,
      awayScore: 1,
      competitionId: 'comp-1',
    });
    expect(fanout.fanout).toHaveBeenCalledWith(
      expect.objectContaining({ teamIds: ['home', 'away'], competitionId: 'comp-1' }),
    );
  });
});
