import { Body, Controller, Headers, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  NotificationService,
  SportsNotificationPayload,
} from '@application/services/notification.service';

interface NotificationFanoutBody {
  event: SportsNotificationPayload;
}

/**
 * Internal fan-out endpoint used by websocket-service.
 *
 * WebSocket has no direct access to the auth database; it forwards the
 * normalized sports event here so auth-service can apply user preferences and
 * persist one in-app notification per recipient.
 */
@Controller('internal/notifications')
export class InternalNotificationController {
  constructor(
    private readonly notifications: NotificationService,
    private readonly config: ConfigService,
  ) {}

  @Post('fanout')
  @HttpCode(202)
  async fanout(
    @Headers('x-internal-token') token: string | undefined,
    @Body() body: NotificationFanoutBody,
  ) {
    const expected = this.config.get<string>('INTERNAL_AUDIT_TOKEN');
    const nodeEnv = this.config.get<string>('NODE_ENV') ?? 'development';
    if (!expected && nodeEnv !== 'test') {
      throw new UnauthorizedException('INTERNAL_AUDIT_TOKEN is not configured');
    }
    if (expected && token !== expected) {
      throw new UnauthorizedException('Invalid internal service credential');
    }
    if (!body?.event?.eventId || !body.event.type || !body.event.matchId) {
      return { delivered: 0, recipients: [] };
    }
    return this.notifications.fanout(body.event);
  }
}
