import { MatchEventNotificationPublisher } from './match-event-notification.publisher';

describe('MatchEventNotificationPublisher', () => {
  const eventBus = { publish: jest.fn().mockResolvedValue(undefined) };
  const matchRepo = {
    findOne: jest.fn().mockResolvedValue({ id: 'm-1', fixtureId: 'f-1' }),
  };
  const fixtureRepo = {
    findOne: jest.fn().mockResolvedValue({ id: 'f-1', stageId: 'st-1' }),
  };
  const stageRepo = {
    findOne: jest.fn().mockResolvedValue({
      id: 'st-1',
      competitionId: 'comp-1',
      competition: { id: 'comp-1', name: 'NPFL' },
    }),
  };
  const publisher = () =>
    new MatchEventNotificationPublisher(
      eventBus as any,
      matchRepo as any,
      fixtureRepo as any,
      stageRepo as any,
    );

  beforeEach(() => jest.clearAllMocks());

  it('uses a stable id for ingestion-created events', () => {
    const service = publisher();
    expect(
      service.eventIdFor({
        id: 'event-1',
        sourceDocumentId: 'doc-1',
        sourceEventKey: 'goal:0',
      } as any),
    ).toBe('goal:doc-1:goal:0');
  });

  it('uses the event id for manual events', () => {
    expect(publisher().eventIdFor({ id: 'event-1' } as any)).toBe('goal:event-1');
  });

  it('publishes a correction on the same event id', async () => {
    const service = publisher();
    await service.publishGoal(
      {
        id: 'event-1',
        matchId: 'm-1',
        eventType: 'GOAL',
        teamId: 'team-1',
        playerId: 'p-1',
        minute: 55,
      } as any,
      'corrected',
    );

    expect(eventBus.publish).toHaveBeenCalledWith(
      'goal.corrected',
      expect.objectContaining({
        eventId: 'goal:event-1',
        notificationTitle: 'Goal corrected',
        competitionId: 'comp-1',
      }),
      'competitions-service',
    );
  });

  it('publishes penalties as goal notifications', async () => {
    const service = publisher();
    await service.publishGoal(
      {
        id: 'event-2',
        matchId: 'm-1',
        eventType: 'PENALTY',
        teamId: 'team-1',
        playerId: 'p-1',
        minute: 70,
      } as any,
      'created',
    );
    expect(eventBus.publish).toHaveBeenCalledWith(
      'goal.scored',
      expect.objectContaining({ eventId: 'goal:event-2', teamId: 'team-1' }),
      'competitions-service',
    );
  });

  it('does not publish non-goal updates as goal notifications', async () => {
    const service = publisher();
    await service.publishGoal(
      { id: 'event-1', matchId: 'm-1', eventType: 'YELLOW_CARD' } as any,
      'created',
    );
    expect(eventBus.publish).not.toHaveBeenCalled();
  });
});
