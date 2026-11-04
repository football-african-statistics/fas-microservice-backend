import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PaymentCallbackController } from './payment-callback.controller';
import { SubscriptionPaymentOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-payment.orm-entity';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { USER_MANAGEMENT } from '@domain/ports/user-management.interface';

jest.mock('@fas/shared', () => ({
  EmailService: jest.fn().mockImplementation(() => ({
    sendPaymentConfirmation: jest.fn().mockResolvedValue(true),
    sendWelcome: jest.fn().mockResolvedValue(true),
  })),
}));

import { EmailService } from '@fas/shared';

describe('PaymentCallbackController', () => {
  let controller: PaymentCallbackController;
  let paymentRepo: any;
  let subscriptionRepo: any;
  let planRepo: any;
  let emailService: any;
  let userManagement: any;

  beforeEach(async () => {
    paymentRepo = {
      findOne: jest.fn(),
      save: jest.fn((entity) => entity),
    };
    subscriptionRepo = {
      findOne: jest.fn(),
      save: jest.fn((entity) => entity),
    };
    planRepo = {
      findOne: jest.fn(),
    };
    emailService = {
      sendPaymentConfirmation: jest.fn().mockResolvedValue(true),
      sendWelcome: jest.fn().mockResolvedValue(true),
    };
    userManagement = {
      assignRole: jest.fn().mockResolvedValue(undefined),
      removeRole: jest.fn().mockResolvedValue(undefined),
      userExists: jest.fn().mockResolvedValue(false),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentCallbackController],
      providers: [
        { provide: getRepositoryToken(SubscriptionPaymentOrmEntity), useValue: paymentRepo },
        { provide: getRepositoryToken(UserSubscriptionOrmEntity), useValue: subscriptionRepo },
        { provide: getRepositoryToken(SubscriptionPlanOrmEntity), useValue: planRepo },
        { provide: USER_MANAGEMENT, useValue: userManagement },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();

    controller = module.get(PaymentCallbackController);
  });

  const successBody = {
    code: 0,
    status: 'Success' as const,
    amount: '500.00',
    currency: 'EUR',
    invoiceNumber: 'FAS1234567',
    message: 'Approved',
    transactionID: 'tx-abc-123',
  };

  const failBody = {
    code: 1,
    status: 'Failed' as const,
    amount: '500.00',
    currency: 'EUR',
    invoiceNumber: 'FAS1234567',
    message: 'Declined',
    transactionID: '',
  };

  it('should return received:true when payment not found', async () => {
    paymentRepo.findOne.mockResolvedValue(null);
    const result = await controller.handleCallback(successBody);
    expect(result).toEqual({ received: true });
  });

  it('should activate subscription on successful payment', async () => {
    const payment = {
      id: 'pay-1',
      subscriptionId: 'sub-1',
      invoiceNumber: 'FAS1234567',
      gatewayTxId: undefined,
      paymentStatus: 'PENDING',
      amount: 500,
    };
    const subscription = {
      id: 'sub-1',
      userId: 'user@test.com',
      planId: 'plan-1',
      status: 'PENDING_PAYMENT',
    };
    const plan = { id: 'plan-1', name: 'Clubs', roleCode: 'CLUB_ADMIN' };

    paymentRepo.findOne.mockResolvedValue(payment);
    subscriptionRepo.findOne.mockResolvedValue(subscription);
    planRepo.findOne.mockResolvedValue(plan);

    await controller.handleCallback(successBody);

    expect(payment.paymentStatus).toBe('COMPLETED');
    expect(payment.gatewayTxId).toBe('tx-abc-123');
    expect(subscription.status).toBe('ACTIVE');
    expect(paymentRepo.save).toHaveBeenCalledWith(payment);
    expect(subscriptionRepo.save).toHaveBeenCalledWith(subscription);
  });

  it('should send emails on successful payment', async () => {
    const payment = {
      id: 'pay-1',
      subscriptionId: 'sub-1',
      invoiceNumber: 'FAS1234567',
      gatewayTxId: undefined,
      paymentStatus: 'PENDING',
      amount: 500,
      currency: 'EUR',
    };
    const subscription = {
      id: 'sub-1',
      userId: 'user@test.com',
      planId: 'plan-1',
      status: 'PENDING_PAYMENT',
    };
    const plan = { id: 'plan-1', name: 'Clubs', roleCode: 'CLUB_ADMIN' };

    paymentRepo.findOne.mockResolvedValue(payment);
    subscriptionRepo.findOne.mockResolvedValue(subscription);
    planRepo.findOne.mockResolvedValue(plan);

    await controller.handleCallback(successBody);

    expect(emailService.sendPaymentConfirmation).toHaveBeenCalledWith(
      'user@test.com',
      'Clubs',
      500,
      'EUR',
    );
    expect(emailService.sendWelcome).toHaveBeenCalledWith('user@test.com', 'Clubs');
  });

  it('should mark payment as FAILED on failed callback', async () => {
    const payment = {
      id: 'pay-1',
      subscriptionId: 'sub-1',
      invoiceNumber: 'FAS1234567',
      gatewayTxId: undefined,
      paymentStatus: 'PENDING',
    };
    const subscription = { id: 'sub-1', userId: 'user@test.com', status: 'PENDING_PAYMENT' };

    paymentRepo.findOne.mockResolvedValue(payment);
    subscriptionRepo.findOne.mockResolvedValue(subscription);

    await controller.handleCallback(failBody);

    expect(payment.paymentStatus).toBe('FAILED');
    expect(subscription.status).toBe('PAYMENT_FAILED');
  });
});
