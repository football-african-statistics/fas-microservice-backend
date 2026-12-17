import { ForbiddenException } from '@nestjs/common';
import {
  isNotificationFor,
  NotificationResolver,
  notificationRecipient,
} from './notification.resolver';
import { NOTIFICATION_EVENTS } from './constants/events';

describe('NotificationResolver', () => {
  const user = { sub: 'sub-1', role: 'FAN', roles: ['FAN'] };
  const payload: { myNotification: any } = {
    myNotification: {
      id: 'n-1',
      recipientSub: 'sub-1',
      type: 'GOAL',
      title: 'Goal',
      body: 'Goal',
      data: {},
      createdAt: new Date().toISOString(),
    },
  };

  it('matches only the authenticated recipient', () => {
    expect(notificationRecipient(payload)).toBe('sub-1');
    expect(isNotificationFor(payload, 'sub-1')).toBe(true);
    expect(isNotificationFor(payload, 'sub-2')).toBe(false);
    expect(isNotificationFor(payload, '')).toBe(false);
  });

  it('requires an authenticated user for the subscription', () => {
    const resolver = new NotificationResolver({ asyncIterator: jest.fn() } as any, {} as any);
    expect(() => resolver.myNotification({ user: null })).toThrow(ForbiddenException);
  });

  it('uses the shared user-notification channel for authenticated users', () => {
    const pubSub = {
      asyncIterator: jest.fn().mockReturnValue({
        next: jest.fn().mockResolvedValue({ value: {}, done: false }),
        return: jest.fn(),
      }),
    };
    const access = {
      isUsable: jest.fn().mockResolvedValue(true),
      getAccess: jest.fn().mockResolvedValue({ roles: ['FAN'], suspended: false }),
    };
    const resolver = new NotificationResolver(pubSub as any, access as any);
    const iterator = resolver.myNotification({ user } as any);
    expect(iterator).toBeDefined();
    expect(pubSub.asyncIterator).toHaveBeenCalledWith(NOTIFICATION_EVENTS.userNotification);
  });

  it('stops a suspended user before yielding another event', async () => {
    const source = {
      next: jest.fn().mockResolvedValue({ value: { myNotification: {} }, done: false }),
      return: jest.fn().mockResolvedValue({ value: undefined, done: true }),
    };
    const pubSub = { asyncIterator: jest.fn().mockReturnValue(source) };
    const access = {
      isUsable: jest.fn().mockResolvedValue(false),
      getAccess: jest.fn(),
    };
    const resolver = new NotificationResolver(pubSub as any, access as any);
    const iterator = resolver.myNotification({ user } as any);

    await expect(iterator.next()).rejects.toBeInstanceOf(ForbiddenException);
    expect(source.next).not.toHaveBeenCalled();
  });
});
