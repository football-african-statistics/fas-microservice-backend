import { UnauthorizedException } from '@nestjs/common';
import { InternalNotificationController } from './internal-notification.controller';

describe('InternalNotificationController', () => {
  const notifications = {
    fanout: jest.fn().mockResolvedValue({ delivered: 1, recipients: ['sub-1'] }),
  };
  const config = (env: string, token?: string) => ({
    get: jest.fn((key: string) => {
      if (key === 'NODE_ENV') return env;
      if (key === 'INTERNAL_AUDIT_TOKEN') return token;
      return undefined;
    }),
  });
  const controller = (env = 'production', token?: string) =>
    new InternalNotificationController(notifications as any, config(env, token) as any);

  beforeEach(() => jest.clearAllMocks());

  it('rejects fan-out without the internal service token', async () => {
    const ctrl = controller('production', 'secret');
    await expect(
      ctrl.fanout('wrong', {
        event: {
          eventId: 'e1',
          type: 'GOAL',
          title: 'Goal',
          body: 'Goal',
          matchId: 'm1',
          occurredAt: new Date().toISOString(),
        },
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(notifications.fanout).not.toHaveBeenCalled();
  });

  it('rejects production requests when no token is configured', async () => {
    const ctrl = controller('production', undefined);
    await expect(
      ctrl.fanout(undefined, {
        event: {
          eventId: 'e1',
          type: 'GOAL',
          title: 'Goal',
          body: 'Goal',
          matchId: 'm1',
          occurredAt: new Date().toISOString(),
        },
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('fans out a valid event for an authenticated service', async () => {
    const ctrl = controller('production', 'secret');
    const event = {
      eventId: 'e1',
      type: 'GOAL' as const,
      title: 'Goal',
      body: 'Goal',
      matchId: 'm1',
      occurredAt: new Date().toISOString(),
    };
    await expect(ctrl.fanout('secret', { event })).resolves.toEqual({
      delivered: 1,
      recipients: ['sub-1'],
    });
    expect(notifications.fanout).toHaveBeenCalledWith(event);
  });

  it('ignores malformed events', async () => {
    const ctrl = controller('test');
    await expect(ctrl.fanout(undefined, { event: {} as any })).resolves.toEqual({
      delivered: 0,
      recipients: [],
    });
    expect(notifications.fanout).not.toHaveBeenCalled();
  });
});
