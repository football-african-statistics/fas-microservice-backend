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
    const resolver = new NotificationResolver({ asyncIterator: jest.fn() } as any);
    expect(() => resolver.myNotification({ user: null })).toThrow(ForbiddenException);
  });

  it('uses the shared user-notification channel for authenticated users', () => {
    const pubSub = { asyncIterator: jest.fn().mockReturnValue('iterator') };
    const resolver = new NotificationResolver(pubSub as any);
    expect(resolver.myNotification({ user } as any)).toBe('iterator');
    expect(pubSub.asyncIterator).toHaveBeenCalledWith(NOTIFICATION_EVENTS.userNotification);
  });
});
