import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual, Between } from 'typeorm';
import { EmailService } from '@fas/shared';
import { UserManagement, USER_MANAGEMENT } from '@domain/ports/user-management.interface';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';

@Injectable()
export class SubscriptionExpiryJob {
  private readonly logger = new Logger(SubscriptionExpiryJob.name);

  constructor(
    @InjectRepository(UserSubscriptionOrmEntity)
    private readonly subscriptionRepo: Repository<UserSubscriptionOrmEntity>,
    @Inject(USER_MANAGEMENT) private readonly userManagement: UserManagement,
    private readonly emailService: EmailService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async handleExpiry() {
    const now = new Date();

    // 1. Expire overdue subscriptions
    const expired = await this.subscriptionRepo.find({
      where: {
        status: 'ACTIVE',
        endDate: LessThanOrEqual(now),
      },
      relations: ['plan'],
    });

    for (const sub of expired) {
      sub.status = 'EXPIRED';
      await this.subscriptionRepo.save(sub);
      // Remove role from user
      if (sub.plan?.roleCode) {
        await this.userManagement.removeRole(sub.userId, sub.plan.roleCode);
      }
      this.logger.log(`Subscription ${sub.id} expired for user ${sub.userId}`);
    }

    if (expired.length > 0) {
      this.logger.log(`Expired ${expired.length} subscriptions`);
    }

    // 2. Find subscriptions expiring in 7 days (for reminder)
    const sevenDaysFromNow = new Date(now);
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    const expiringSoon = await this.subscriptionRepo.find({
      where: {
        status: 'ACTIVE',
        endDate: Between(now, sevenDaysFromNow),
      },
      relations: ['plan'],
    });

    for (const sub of expiringSoon) {
      this.logger.log(
        `Subscription ${sub.id} for user ${sub.userId} expires on ${sub.endDate.toISOString().split('T')[0]}`,
      );
      // Send renewal reminder email
      await this.emailService.sendRenewalReminder(
        sub.userId,
        sub.plan?.name || 'FAS Membership',
        sub.endDate.toISOString().split('T')[0],
      );
    }

    if (expiringSoon.length > 0) {
      this.logger.log(`${expiringSoon.length} subscriptions expiring within 7 days`);
    }
  }
}
