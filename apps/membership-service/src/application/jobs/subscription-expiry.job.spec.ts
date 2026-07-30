import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SubscriptionExpiryJob } from './subscription-expiry.job';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { USER_MANAGEMENT } from '@domain/ports/user-management.interface';

jest.mock('@fas/shared', () => ({
  EmailService: jest.fn().mockImplementation(() => ({
    sendRenewalReminder: jest.fn().mockResolvedValue(true),
  })),
}));

import { EmailService } from '@fas/shared';

describe('SubscriptionExpiryJob', () => {
  let job: SubscriptionExpiryJob;
  let subscriptionRepo: any;
  let emailService: any;
  let userManagement: any;

  beforeEach(async () => {
    subscriptionRepo = {
      find: jest.fn(),
      save: jest.fn((entity) => entity),
    };
    emailService = {
      sendRenewalReminder: jest.fn().mockResolvedValue(true),
    };
    userManagement = {
      assignRole: jest.fn().mockResolvedValue(undefined),
      removeRole: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionExpiryJob,
        { provide: getRepositoryToken(UserSubscriptionOrmEntity), useValue: subscriptionRepo },
        { provide: USER_MANAGEMENT, useValue: userManagement },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();

    job = module.get(SubscriptionExpiryJob);
  });

  it('should expire overdue subscriptions', async () => {
    const expiredSub = { id: 'sub-1', userId: 'user@test.com', status: 'ACTIVE', endDate: new Date('2020-01-01'), plan: { roleCode: 'CLUB_ADMIN' } };

    subscriptionRepo.find
      .mockResolvedValueOnce([expiredSub]) // expired query
      .mockResolvedValueOnce([]); // expiring soon query

    await job.handleExpiry();

    expect(expiredSub.status).toBe('EXPIRED');
    expect(subscriptionRepo.save).toHaveBeenCalledWith(expiredSub);
    expect(userManagement.removeRole).toHaveBeenCalledWith('user@test.com', 'CLUB_ADMIN');
  });

  it('should send renewal reminders for subscriptions expiring in 7 days', async () => {
    const soon = new Date();
    soon.setDate(soon.getDate() + 5);
    const expiringSub = { id: 'sub-2', userId: 'user2@test.com', status: 'ACTIVE', endDate: soon, plan: { name: 'Agents' } };

    subscriptionRepo.find
      .mockResolvedValueOnce([]) // no expired
      .mockResolvedValueOnce([expiringSub]); // expiring soon

    await job.handleExpiry();

    expect(emailService.sendRenewalReminder).toHaveBeenCalledWith(
      'user2@test.com',
      'Agents',
      expect.any(String),
    );
  });

  it('should not send emails if no subscriptions are expiring', async () => {
    subscriptionRepo.find
      .mockResolvedValueOnce([]) // no expired
      .mockResolvedValueOnce([]); // no expiring soon

    await job.handleExpiry();

    expect(emailService.sendRenewalReminder).not.toHaveBeenCalled();
  });
});
