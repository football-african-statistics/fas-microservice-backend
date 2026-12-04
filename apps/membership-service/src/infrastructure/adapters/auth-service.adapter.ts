import { Injectable, Logger } from '@nestjs/common';
import { EventBusService, EVENTS, SubscriptionActivatedPayload, SubscriptionExpiredPayload } from '@fas/shared';
import { UserManagement, UserProfile } from '@domain/ports/user-management.interface';


@Injectable()
export class AuthServiceAdapter implements UserManagement {
  private readonly logger = new Logger(AuthServiceAdapter.name);

  constructor(private readonly eventBus: EventBusService) {}

  async assignRole(email: string, roleCode: string, profile?: UserProfile): Promise<void> {
    const payload: SubscriptionActivatedPayload = {
      email,
      roleCode,
      planName: '',
      subscriptionId: '',
      firstName: profile?.firstName,
      lastName: profile?.lastName,
      phone: profile?.phone,
      city: profile?.city,
      country: profile?.country,
    };

    await this.eventBus.publish(EVENTS.SUBSCRIPTION_ACTIVATED, payload, 'membership-service');
    this.logger.log(`Event ${EVENTS.SUBSCRIPTION_ACTIVATED} published for ${email} → ${roleCode}`);
  }

  async removeRole(email: string, roleCode: string): Promise<void> {
    const payload: SubscriptionExpiredPayload = {
      email,
      roleCode,
      subscriptionId: '',
    };

    await this.eventBus.publish(EVENTS.SUBSCRIPTION_EXPIRED, payload, 'membership-service');
    this.logger.log(`Event ${EVENTS.SUBSCRIPTION_EXPIRED} published for ${email} → remove ${roleCode}`);
  }

  async userExists(_email: string): Promise<boolean> {
    // Not needed with event-driven approach
    return false;
  }
}
