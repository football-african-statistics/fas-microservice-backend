import { UseGuards } from '@nestjs/common';
import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser, JwtAuthGuard } from '@fas/shared';
import { NotificationService } from '@application/services/notification.service';
import {
  MyNotificationsType,
  NotificationPreferencesType,
  UserNotificationType,
} from '../types/notification.type';
import { UpdateNotificationPreferencesInput } from '../inputs/update-notification-preferences.input';

interface Actor {
  sub: string;
  email?: string;
}

@Resolver()
export class NotificationResolver {
  constructor(private readonly notifications: NotificationService) {}

  @UseGuards(JwtAuthGuard)
  @Query(() => NotificationPreferencesType)
  async notificationPreferences(@CurrentUser() actor: Actor) {
    const userId = await this.userIdFor(actor.sub);
    return this.notifications.getPreferences(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Mutation(() => NotificationPreferencesType)
  async updateNotificationPreferences(
    @Args('input') input: UpdateNotificationPreferencesInput,
    @CurrentUser() actor: Actor,
  ) {
    const userId = await this.userIdFor(actor.sub);
    return this.notifications.updatePreferences(userId, input);
  }

  @UseGuards(JwtAuthGuard)
  @Query(() => MyNotificationsType)
  async myNotifications(
    @CurrentUser() actor: Actor,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 50 }) limit: number,
  ): Promise<MyNotificationsType> {
    const userId = await this.userIdFor(actor.sub);
    const [items, unreadCount] = await Promise.all([
      this.notifications.listForUser(userId, limit),
      this.notifications.unreadCount(userId),
    ]);
    return {
      items: items.map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        body: item.body,
        data: item.data,
        readAt: item.readAt ? new Date(item.readAt).toISOString() : null,
        createdAt: new Date(item.createdAt).toISOString(),
        unreadCount,
      })),
      unreadCount,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Mutation(() => Boolean)
  async markNotificationRead(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() actor: Actor,
  ): Promise<boolean> {
    const userId = await this.userIdFor(actor.sub);
    return this.notifications.markRead(userId, id);
  }

  private async userIdFor(cognitoSub: string): Promise<string> {
    const user = await this.notifications.findUserByCognitoSub(cognitoSub);
    if (!user) throw new Error('User not provisioned');
    return user.id;
  }
}
