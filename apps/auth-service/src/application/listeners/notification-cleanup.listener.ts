import { Injectable } from '@nestjs/common';
import { NotificationService } from '@application/services/notification.service';

/**
 * Purges per-user notification data when an account is deleted. Kept as a
 * separate listener so the auth account lifecycle remains the single trigger
 * and notification storage stays an implementation detail.
 */
@Injectable()
export class NotificationCleanupListener {
  constructor(private readonly notifications: NotificationService) {}

  async onAccountDeleted(userId: string): Promise<void> {
    await this.notifications.deleteAllForUser(userId);
  }
}
