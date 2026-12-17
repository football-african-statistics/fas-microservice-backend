import { ForbiddenException, Inject, Logger } from '@nestjs/common';
import { Context, Resolver, Subscription } from '@nestjs/graphql';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { AuthoritativeAccessService } from '@fas/shared';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { assertCurrentUser, guardAsyncIterator, WsContext, WsUser } from '../auth/ws-auth';
import { UserNotification } from './types/user-notification.type';
import { NOTIFICATION_EVENTS } from './constants/events';

export type NotificationPayload = UserNotification & { recipientSub: string };

/** Pure payload shape guard kept separate for direct unit testing. */
export const isNotificationFor = (
  payload: { myNotification?: NotificationPayload } | undefined,
  cognitoSub: string,
): boolean => Boolean(cognitoSub && notificationRecipient(payload) === cognitoSub);

/** Returns the channel key that may receive this notification, or null. */
export const notificationRecipient = (payload: unknown): string | null => {
  if (!payload || typeof payload !== 'object') return null;
  const notification = (payload as { myNotification?: Record<string, unknown> }).myNotification;
  return typeof notification?.recipientSub === 'string' ? notification.recipientSub : null;
};

@Resolver(() => UserNotification)
export class NotificationResolver {
  private readonly logger = new Logger(NotificationResolver.name);

  constructor(
    @Inject(PUB_SUB) private readonly pubSub: RedisPubSub,
    private readonly access: AuthoritativeAccessService,
  ) {}

  @Subscription(() => UserNotification, {
    name: 'myNotification',
    description: 'In-app notification delivered to the authenticated user',
    // A subscription must never be able to select another user's channel.
    // The authenticated Cognito sub is the only accepted recipient.
    filter: (payload, _args, context: WsContext) => {
      const sub = context?.user?.sub;
      return Boolean(sub && isNotificationFor(payload, sub));
    },
  })
  myNotification(@Context() context: WsContext) {
    const user = this.requireUser(context);
    this.logger.log(`Notification subscription started for ${user.sub}`);
    // Revalidate the account before every yielded event: a suspended or
    // deleted user must stop receiving notifications on an open socket.
    return guardAsyncIterator(this.pubSub.asyncIterator(NOTIFICATION_EVENTS.userNotification), () =>
      assertCurrentUser(this.access, context, 'myNotification'),
    );
  }

  private requireUser(context: WsContext): WsUser {
    if (!context?.user?.sub) {
      throw new ForbiddenException('Authentication required for notifications');
    }
    return context.user;
  }
}
