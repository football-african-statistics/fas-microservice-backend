import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EventBusService, EVENTS } from '@fas/shared';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { NOTIFICATION_EVENTS } from './constants/events';
import {
  NotificationFanoutService,
  SportsNotificationPayload,
} from './services/notification-fanout.service';
import { UserNotification } from './types/user-notification.type';

export const minuteLabel = (minute?: number, addedTime?: number): string => {
  if (minute === undefined || minute === null) return '';
  return addedTime ? `${minute}+${addedTime}'` : `${minute}'`;
};

/**
 * Normalizes sports domain events and asks auth-service which users should
 * receive an in-app notification. Only after that authorization fan-out does
 * it publish on the per-user websocket channels.
 */
@Injectable()
export class SportsNotificationListener implements OnModuleInit {
  private readonly logger = new Logger(SportsNotificationListener.name);

  constructor(
    private readonly eventBus: EventBusService,
    private readonly fanoutService: NotificationFanoutService,
    @Inject(PUB_SUB) private readonly pubSub: RedisPubSub,
  ) {}

  onModuleInit(): void {
    this.eventBus.subscribe(EVENTS.GOAL_SCORED, (event) => this.onGoal(event.payload));
    this.eventBus.subscribe(EVENTS.GOAL_CORRECTED, (event) =>
      this.onGoal(event.payload, 'corrected'),
    );
    this.eventBus.subscribe(EVENTS.GOAL_CANCELLED, (event) =>
      this.onGoal(event.payload, 'cancelled'),
    );
    this.eventBus.subscribe(EVENTS.MATCH_FINISHED, (event) => this.onResult(event.payload));
    this.eventBus.subscribe(EVENTS.MATCH_RESULT_CORRECTED, (event) =>
      this.onResult(event.payload, 'corrected'),
    );
    this.eventBus.subscribe(EVENTS.MATCH_RESULT_CANCELLED, (event) =>
      this.onResult(event.payload, 'cancelled'),
    );
    this.logger.log('Listening for sports notifications');
  }

  async onGoal(
    payload: Record<string, any>,
    kind: 'created' | 'corrected' | 'cancelled' = 'created',
  ): Promise<void> {
    if (!payload?.matchId || !payload?.teamId) return;
    const minute = minuteLabel(payload.minute, payload.addedTime);
    const context = payload.competitionName ? ` · ${payload.competitionName}` : '';
    const title =
      payload.notificationTitle ??
      (kind === 'created' ? 'Goal' : kind === 'corrected' ? 'Goal corrected' : 'Goal cancelled');
    const body =
      payload.notificationBody ??
      (kind === 'cancelled'
        ? `Goal cancelled${context}`
        : `${title}${context}${minute ? ` · ${minute}` : ''}`);
    await this.dispatch({
      eventId:
        payload.eventId ??
        `goal:${payload.matchId}:${payload.teamId}:${payload.playerId ?? 'unknown'}:${payload.minute}:${payload.addedTime ?? 0}`,
      type: 'GOAL',
      title,
      body,
      matchId: payload.matchId,
      teamId: payload.teamId,
      playerId: payload.playerId,
      competitionId: payload.competitionId,
      stageId: payload.stageId,
      occurredAt: new Date().toISOString(),
      update: kind !== 'created',
    });
  }

  async onResult(
    payload: Record<string, any>,
    kind: 'created' | 'corrected' | 'cancelled' = 'created',
  ): Promise<void> {
    if (!payload?.matchId) return;
    const score = `${payload.homeScore ?? 0}-${payload.awayScore ?? 0}`;
    const context = payload.competitionName ? ` · ${payload.competitionName}` : '';
    const title =
      payload.notificationTitle ??
      (kind === 'created'
        ? 'Full time'
        : kind === 'corrected'
          ? 'Result corrected'
          : 'Result cancelled');
    const body =
      payload.notificationBody ??
      (kind === 'cancelled' ? `Result cancelled${context}` : `${title}${context} · ${score}`);
    await this.dispatch({
      eventId: `result:${payload.matchId}`,
      type: 'RESULT',
      title,
      body,
      matchId: payload.matchId,
      teamId: payload.homeTeamId,
      teamIds: [payload.homeTeamId, payload.awayTeamId].filter(Boolean),
      competitionId: payload.competitionId,
      stageId: payload.stageId,
      occurredAt: new Date().toISOString(),
      update: kind !== 'created',
    });
  }

  private async dispatch(event: SportsNotificationPayload): Promise<void> {
    const recipients = await this.fanoutService.fanout(event);
    if (recipients.length === 0) return;

    const notification: UserNotification & { recipientSub: string } = {
      id: event.eventId,
      recipientSub: '',
      type: event.type,
      title: event.title,
      body: event.body,
      data: {
        competitionId: event.competitionId,
        stageId: event.stageId,
        matchId: event.matchId,
        teamId: event.teamId,
        teamIds: event.teamIds,
        playerId: event.playerId,
        occurredAt: event.occurredAt,
      },
      createdAt: new Date().toISOString(),
      update: event.update ?? false,
    };

    await Promise.all(
      recipients.map((sub) =>
        this.pubSub.publish(NOTIFICATION_EVENTS.userNotification, {
          myNotification: { ...notification, recipientSub: sub },
        }),
      ),
    );
  }
}
