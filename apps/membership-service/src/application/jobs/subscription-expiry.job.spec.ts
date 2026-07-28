import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SubscriptionExpiryJob } from './subscription-expiry.job';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';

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

  beforeEach(async () => {
    subscriptionRepo = {
      find: jest.fn(),
      save: jest.fn((entity) => entity),
    };
    emailService = {
      sendRenewalReminder: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionExpiryJob,
        { provide: getRepositoryToken(UserSubscriptionOrmEntity), useValue: subscriptionRepo },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();

    job = module.get(SubscriptionExpiryJob);
  });

  it('should expire overdue subscriptions', async () => {
    const expiredSub = { id: 'sub-1', userId: 'user@test.com', status: 'ACTIVE', endDate: new Date('2020-01-01') };

    subscriptionRepo.find
      .mockResolvedValueOnce([expiredSub]) // expired query
      .mockResolvedValueOnce([]); // expiring soon query

    await job.handleExpiry();

    expect(expiredSub.status).toBe('EXPIRED');
    expect(subscriptionRepo.save).toHaveBeenCalledWith(expiredSub);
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
