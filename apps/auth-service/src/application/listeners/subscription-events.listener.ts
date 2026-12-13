import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  EventBusService,
  EVENTS,
  SubscriptionActivatedPayload,
  SubscriptionExpiredPayload,
} from '@fas/shared';
import { UserOrmEntity } from '@infrastructure/persistence/postgres/entities/user.orm-entity';
import { RoleOrmEntity } from '@infrastructure/persistence/postgres/entities/role.orm-entity';
import { UserRoleOrmEntity } from '@infrastructure/persistence/postgres/entities/user-role.orm-entity';
import { UserAccessService } from '../services/user-access.service';
import { AuditService } from '../services/audit.service';

@Injectable()
export class SubscriptionEventsListener implements OnModuleInit {
  private readonly logger = new Logger(SubscriptionEventsListener.name);

  constructor(
    private readonly eventBus: EventBusService,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
    @InjectRepository(RoleOrmEntity)
    private readonly roleRepo: Repository<RoleOrmEntity>,
    @InjectRepository(UserRoleOrmEntity)
    private readonly userRoleRepo: Repository<UserRoleOrmEntity>,
    private readonly userAccess: UserAccessService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe(EVENTS.SUBSCRIPTION_ACTIVATED, async (event) => {
      const payload = event.payload as unknown as SubscriptionActivatedPayload;
      await this.handleActivated(payload);
    });

    this.eventBus.subscribe(EVENTS.SUBSCRIPTION_EXPIRED, async (event) => {
      const payload = event.payload as unknown as SubscriptionExpiredPayload;
      await this.handleExpired(payload);
    });
  }

  private async handleActivated(payload: SubscriptionActivatedPayload) {
    const { email, roleCode, firstName, lastName, phone, city, country } = payload;
    this.logger.log(`Handling subscription.activated for ${email} → ${roleCode}`);

    // 1. Find or create user
    let user = await this.userRepo.findOne({ where: { email } });
    if (!user) {
      user = this.userRepo.create({
        email,
        cognitoSub: `pending_${email}`,
        firstName,
        lastName,
        phone,
        city,
        country,
      });
      await this.userRepo.save(user);
      this.logger.log(`User created: ${email}`);
    } else {
      if (!user.firstName && firstName) user.firstName = firstName;
      if (!user.lastName && lastName) user.lastName = lastName;
      if (!user.phone && phone) user.phone = phone;
      if (!user.city && city) user.city = city;
      if (!user.country && country) user.country = country;
      await this.userRepo.save(user);
    }

    const role = await this.roleRepo.findOne({ where: { code: roleCode, isActive: true } });
    if (!role) {
      this.logger.warn(`Role ${roleCode} not found`);
      return;
    }

    const existing = await this.userRoleRepo.findOne({
      where: { userId: user.id, role: { id: role.id } },
    });

    let assigned = false;
    if (!existing) {
      const userRole = this.userRoleRepo.create({ userId: user.id, role });
      await this.userRoleRepo.save(userRole);
      assigned = true;
      this.logger.log(`Role ${roleCode} assigned to ${email}`);
    }

    await this.userAccess.invalidate(user.id);
    await this.audit.record({
      actorSub: 'system:subscription',
      actorRole: 'SYSTEM',
      action: assigned ? 'subscription.role_assigned' : 'subscription.role_synced',
      serviceName: 'auth-service',
      entityType: 'user',
      entityId: user.id,
      payload: { email, roleCode },
    });
  }

  private async handleExpired(payload: SubscriptionExpiredPayload) {
    const { email, roleCode } = payload;
    this.logger.log(`Handling subscription.expired for ${email} → remove ${roleCode}`);

    const user = await this.userRepo.findOne({ where: { email } });
    if (!user) return;

    const role = await this.roleRepo.findOne({ where: { code: roleCode } });
    if (!role) return;

    await this.userRoleRepo.delete({ userId: user.id, role: { id: role.id } });
    await this.userAccess.invalidate(user.id);
    await this.audit.record({
      actorSub: 'system:subscription',
      actorRole: 'SYSTEM',
      action: 'subscription.role_revoked',
      serviceName: 'auth-service',
      entityType: 'user',
      entityId: user.id,
      payload: { email, roleCode },
    });
    this.logger.log(`Role ${roleCode} removed from ${email}`);
  }
}
