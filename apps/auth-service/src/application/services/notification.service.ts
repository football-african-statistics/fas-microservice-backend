import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { NotificationPreferenceOrmEntity } from '@infrastructure/persistence/postgres/entities/notification-preference.orm-entity';
import { UserNotificationOrmEntity } from '@infrastructure/persistence/postgres/entities/user-notification.orm-entity';
import { UserOrmEntity } from '@infrastructure/persistence/postgres/entities/user.orm-entity';
import { UserNotificationType } from '@domain/types/user-notification.type';

export interface NotificationPreferencesInput {
  goalsEnabled?: boolean;
  resultsEnabled?: boolean;
  leagueIds?: string[];
  clubIds?: string[];
  playerIds?: string[];
}

export interface SportsNotificationPayload {
  eventId: string;
  type: UserNotificationType;
  title: string;
  body: string;
  competitionId?: string;
  stageId?: string;
  matchId: string;
  teamId?: string;
  /** For results, both participating teams are valid notification targets. */
  teamIds?: string[];
  playerId?: string;
  occurredAt: string;
  /** When true, replace the existing notification with this event id. */
  update?: boolean;
}

export interface NotificationFanoutResult {
  delivered: number;
  recipients: string[];
}

/**
 * Stores per-user delivery preferences and resolves which users should receive
 * a sports event. Matching is intentionally done here, in auth-service (the
 * source of truth for user identity and preferences), so the websocket layer
 * only transports already-authorized notifications.
 */
@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(NotificationPreferenceOrmEntity)
    private readonly preferenceRepo: Repository<NotificationPreferenceOrmEntity>,
    @InjectRepository(UserNotificationOrmEntity)
    private readonly notificationRepo: Repository<UserNotificationOrmEntity>,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}

  async findUserByCognitoSub(cognitoSub: string): Promise<UserOrmEntity | null> {
    return this.userRepo.findOne({ where: { cognitoSub } });
  }

  async getPreferences(userId: string): Promise<NotificationPreferenceOrmEntity> {
    const existing = await this.preferenceRepo.findOne({ where: { userId } });
    if (existing) return existing;
    return this.preferenceRepo.save(
      this.preferenceRepo.create({
        userId,
        goalsEnabled: true,
        resultsEnabled: true,
        leagueIds: [],
        clubIds: [],
        playerIds: [],
      }),
    );
  }

  async updatePreferences(
    userId: string,
    input: NotificationPreferencesInput,
  ): Promise<NotificationPreferenceOrmEntity> {
    const current = await this.getPreferences(userId);
    const normalized = this.normalizeInput(input);
    const merged = this.preferenceRepo.merge(current, normalized);
    return this.preferenceRepo.save(merged);
  }

  async listForUser(userId: string, limit = 50): Promise<UserNotificationOrmEntity[]> {
    return this.notificationRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: Math.min(100, Math.max(1, limit)),
    });
  }

  async markRead(userId: string, notificationId: string): Promise<boolean> {
    const result = await this.notificationRepo.update(
      { id: notificationId, userId },
      { readAt: new Date() },
    );
    return (result.affected ?? 0) > 0;
  }

  async unreadCount(userId: string): Promise<number> {
    return this.notificationRepo.count({ where: { userId, readAt: IsNull() } });
  }

  /**
   * Resolves recipients and persists one copy per user. Returns the Cognito
   * subs (websocket channel keys) that accepted the notification.
   */
  async fanout(payload: SportsNotificationPayload): Promise<NotificationFanoutResult> {
    // Filter by delivery type first so a large user base does not scan every
    // preference row for every goal. Target matching stays in memory because
    // it combines three independent array columns.
    const typeFilter = payload.type === 'GOAL' ? { goalsEnabled: true } : { resultsEnabled: true };
    const preferences = await this.preferenceRepo.find({
      where: typeFilter,
    });
    if (preferences.length === 0) return { delivered: 0, recipients: [] };

    const users = await this.userRepo.find({
      where: preferences.map((preference) => ({ id: preference.userId, isActive: true })),
      select: ['id', 'cognitoSub'],
    });
    const userById = new Map(users.map((user) => [user.id, user]));
    const recipients: string[] = [];

    for (const preference of preferences) {
      const user = userById.get(preference.userId);
      if (!user || !this.matches(preference, payload)) continue;

      try {
        if (payload.update) {
          const existing = await this.notificationRepo.findOne({
            where: { userId: preference.userId, eventId: payload.eventId },
          });
          if (!existing) {
            // The corrected entity changed to a different recipient (e.g. the
            // goal was reassigned to another player/team). Create the
            // notification for this newly matching user instead of dropping
            // the update as if it were a retry.
            const created = this.notificationRepo.create({
              userId: preference.userId,
              eventId: payload.eventId,
              type: payload.type,
              title: payload.title,
              body: payload.body,
              data: {
                competitionId: payload.competitionId,
                stageId: payload.stageId,
                matchId: payload.matchId,
                teamId: payload.teamId,
                teamIds: payload.teamIds,
                playerId: payload.playerId,
                occurredAt: payload.occurredAt,
              },
            });
            await this.notificationRepo.save(created);
            recipients.push(user.cognitoSub);
            continue;
          }
          await this.notificationRepo.update(
            { id: existing.id },
            {
              type: payload.type,
              title: payload.title,
              body: payload.body,
              data: {
                competitionId: payload.competitionId,
                stageId: payload.stageId,
                matchId: payload.matchId,
                teamId: payload.teamId,
                teamIds: payload.teamIds,
                playerId: payload.playerId,
                occurredAt: payload.occurredAt,
              },
            },
          );
          recipients.push(user.cognitoSub);
          continue;
        }

        const notification = this.notificationRepo.create({
          userId: preference.userId,
          eventId: payload.eventId,
          type: payload.type,
          title: payload.title,
          body: payload.body,
          data: {
            competitionId: payload.competitionId,
            stageId: payload.stageId,
            matchId: payload.matchId,
            teamId: payload.teamId,
            teamIds: payload.teamIds,
            playerId: payload.playerId,
            occurredAt: payload.occurredAt,
          },
        });
        await this.notificationRepo.save(notification);
        recipients.push(user.cognitoSub);
      } catch (error: any) {
        // The unique (user_id, event_id) key makes retries idempotent. A
        // duplicate means the user already received this event through a
        // previous delivery, so do not push it again over WebSocket.
        if (error?.code !== '23505') throw error;
      }
    }

    return { delivered: recipients.length, recipients };
  }

  private matches(
    preference: NotificationPreferenceOrmEntity,
    payload: SportsNotificationPayload,
  ): boolean {
    if (payload.type === 'GOAL' && !preference.goalsEnabled) return false;
    if (payload.type === 'RESULT' && !preference.resultsEnabled) return false;

    const leagueMatch = Boolean(
      payload.competitionId && preference.leagueIds?.includes(payload.competitionId),
    );
    const teamIds = new Set(
      [payload.teamId, ...(payload.teamIds ?? [])].filter(Boolean) as string[],
    );
    const clubMatch = [...teamIds].some((teamId) => preference.clubIds?.includes(teamId));
    const playerMatch = Boolean(
      payload.playerId && preference.playerIds?.includes(payload.playerId),
    );

    // Empty target lists mean "use my favourites": the target ids are
    // collected from the user's favorites on the client and sent as explicit
    // lists at subscription time. If there are no targets at all, do not
    // broadcast to everyone.
    const hasExplicitTargets =
      (preference.leagueIds?.length ?? 0) +
        (preference.clubIds?.length ?? 0) +
        (preference.playerIds?.length ?? 0) >
      0;
    if (!hasExplicitTargets) return false;

    return leagueMatch || clubMatch || playerMatch;
  }

  private normalizeInput(input: NotificationPreferencesInput): NotificationPreferencesInput {
    return {
      ...(input.goalsEnabled !== undefined && { goalsEnabled: Boolean(input.goalsEnabled) }),
      ...(input.resultsEnabled !== undefined && {
        resultsEnabled: Boolean(input.resultsEnabled),
      }),
      ...(input.leagueIds !== undefined && {
        leagueIds: [...new Set(input.leagueIds.map((id) => id.trim()).filter(Boolean))],
      }),
      ...(input.clubIds !== undefined && {
        clubIds: [...new Set(input.clubIds.map((id) => id.trim()).filter(Boolean))],
      }),
      ...(input.playerIds !== undefined && {
        playerIds: [...new Set(input.playerIds.map((id) => id.trim()).filter(Boolean))],
      }),
    };
  }

  /**
   * Deletes all notifications for a user. Used by account deletion flows and
   * tests so no data is left behind.
   */
  async deleteAllForUser(userId: string): Promise<void> {
    await this.notificationRepo.delete({ userId });
    await this.preferenceRepo.delete({ userId });
  }
}
