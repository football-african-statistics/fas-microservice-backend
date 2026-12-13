import { StandingsResolver, filterStandingsUpdated } from './standings.resolver';
import { STANDINGS_EVENTS } from './constants/events';
import { StandingsNotificationController } from './standings-notification.controller';

describe('standings realtime channel', () => {
  it('filters updates by the subscribed stage', () => {
    const pubSub = { asyncIterator: jest.fn().mockReturnValue('iterator') };
    const resolver = new StandingsResolver(pubSub as any);
    expect(resolver.standingsUpdated('stage-1')).toBe('iterator');
    expect(pubSub.asyncIterator).toHaveBeenCalledWith(STANDINGS_EVENTS.standingsUpdated);
  });

  it('only delivers updates for the subscribed stage', () => {
    const payload = { standingsUpdated: { stageId: 'stage-1' } };
    expect(filterStandingsUpdated(payload, { stageId: 'stage-1' })).toBe(true);
    expect(filterStandingsUpdated(payload, { stageId: 'stage-2' })).toBe(false);
    expect(filterStandingsUpdated({}, { stageId: 'stage-1' })).toBe(false);
  });

  it('publishes the stage/competition payload with an updatedAt timestamp', async () => {
    const publish = jest.fn().mockResolvedValue(undefined);
    const controller = new StandingsNotificationController({ publish } as any);
    const result = await controller.notifyStandingsUpdated({
      stageId: 'stage-1',
      competitionId: 'comp-1',
      seasonId: 'season-1',
    });

    expect(result).toEqual({ success: true });
    expect(publish).toHaveBeenCalledWith(
      STANDINGS_EVENTS.standingsUpdated,
      expect.objectContaining({
        standingsUpdated: expect.objectContaining({
          stageId: 'stage-1',
          competitionId: 'comp-1',
          seasonId: 'season-1',
          updatedAt: expect.any(String),
        }),
      }),
    );
  });

  it('returns failure instead of throwing when publishing fails', async () => {
    const controller = new StandingsNotificationController({
      publish: jest.fn().mockRejectedValue(new Error('redis down')),
    } as any);
    await expect(controller.notifyStandingsUpdated({ stageId: 'stage-1' })).resolves.toEqual({
      success: false,
    });
  });
});
