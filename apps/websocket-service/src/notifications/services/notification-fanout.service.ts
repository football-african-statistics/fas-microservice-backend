import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SportsNotificationPayload {
  eventId: string;
  type: 'GOAL' | 'RESULT';
  title: string;
  body: string;
  competitionId?: string;
  stageId?: string;
  matchId: string;
  teamId?: string;
  teamIds?: string[];
  playerId?: string;
  occurredAt: string;
  /** Replace an existing notification with the same event id. */
  update?: boolean;
}

/** Calls auth-service's internal fan-out endpoint (source of preferences/users). */
@Injectable()
export class NotificationFanoutService {
  private readonly logger = new Logger(NotificationFanoutService.name);

  constructor(private readonly config: ConfigService) {}

  async fanout(event: SportsNotificationPayload): Promise<string[]> {
    const base = this.config.get<string>('AUTH_SERVICE_URL') ?? 'http://auth:3001/graphql';
    const url = `${base.replace(/\/graphql\/?$/, '').replace(/\/$/, '')}/internal/notifications/fanout`;
    const token = this.config.get<string>('INTERNAL_AUDIT_TOKEN') ?? '';

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-internal-service': this.config.get<string>('SERVICE_NAME') ?? 'websocket',
          ...(token ? { 'x-internal-token': token } : {}),
        },
        body: JSON.stringify({ event }),
        signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) {
        this.logger.warn(`Notification fan-out failed: HTTP ${response.status}`);
        return [];
      }
      const result = (await response.json()) as { recipients?: string[] };
      return result.recipients ?? [];
    } catch (error: any) {
      this.logger.warn(`Notification fan-out unavailable: ${error?.message ?? error}`);
      return [];
    }
  }
}
