import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { CheckoutSubscriptionHandler } from './checkout-subscription.handler';
import { CheckoutSubscriptionCommand } from '../checkout-subscription.command';
import { PAYMENT_GATEWAY_CARD, PAYMENT_GATEWAY_CRYPTO } from '@domain/ports/payment-gateway.interface';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { SubscriptionPaymentOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-payment.orm-entity';

describe('CheckoutSubscriptionHandler', () => {
  let handler: CheckoutSubscriptionHandler;
  let planRepo: any;
  let subscriptionRepo: any;
  let paymentRepo: any;
  let cardGateway: any;
  let cryptoGateway: any;

  beforeEach(async () => {
    planRepo = {
      findOne: jest.fn(),
    };
    subscriptionRepo = {
      create: jest.fn((data) => ({ id: 'sub-123', ...data })),
      save: jest.fn((entity) => entity),
    };
    paymentRepo = {
      create: jest.fn((data) => ({ id: 'pay-123', ...data })),
      save: jest.fn((entity) => entity),
    };
    cardGateway = {
      processPayment: jest.fn(),
    };
    cryptoGateway = {
      processPayment: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckoutSubscriptionHandler,
        { provide: getRepositoryToken(SubscriptionPlanOrmEntity), useValue: planRepo },
        { provide: getRepositoryToken(UserSubscriptionOrmEntity), useValue: subscriptionRepo },
        { provide: getRepositoryToken(SubscriptionPaymentOrmEntity), useValue: paymentRepo },
        { provide: PAYMENT_GATEWAY_CARD, useValue: cardGateway },
        { provide: PAYMENT_GATEWAY_CRYPTO, useValue: cryptoGateway },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue('https://example.com') } },
      ],
    }).compile();

    handler = module.get(CheckoutSubscriptionHandler);
  });

  const baseInput = {
    planId: 'plan-123',
    billingPeriod: 'ANNUAL',
    paymentMethod: 'BASIC_CARD',
    firstName: 'Kemi',
    lastName: 'Nkono',
    email: 'kemi@test.com',
    phone: '237690123456',
    ip: '192.168.1.1',
    city: 'Douala',
    state: 'Littoral',
    street1: 'Rue 42',
    country: 'CM',
    postalCode: '00237',
    cardNumber: '4000000000000002',
    expMonth: '12',
    expYear: '2032',
    cvv: '134',
  };

  it('should throw BadRequestException if plan not found', async () => {
    planRepo.findOne.mockResolvedValue(null);

    await expect(
      handler.execute(new CheckoutSubscriptionCommand(baseInput as any)),
    ).rejects.toThrow(BadRequestException);
  });

  it('should create subscription with PENDING_PAYMENT status', async () => {
    planRepo.findOne.mockResolvedValue({ id: 'plan-123', priceAnnual: 500, priceMonthly: 50, isActive: true });
    cardGateway.processPayment.mockResolvedValue({
      code: 1, status: 'Pending', invoiceNumber: 'FAS123', message: '3ds', transactionId: '', redirectUrl: 'https://3ds.url',
    });

    await handler.execute(new CheckoutSubscriptionCommand(baseInput as any));

    expect(subscriptionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PENDING_PAYMENT', userId: 'kemi@test.com' }),
    );
    expect(subscriptionRepo.save).toHaveBeenCalled();
  });

  it('should use annual price when billingPeriod is ANNUAL', async () => {
    planRepo.findOne.mockResolvedValue({ id: 'plan-123', priceAnnual: 500, priceMonthly: 50, isActive: true });
    cardGateway.processPayment.mockResolvedValue({
      code: 1, status: 'Pending', invoiceNumber: 'FAS123', message: '3ds', transactionId: '', redirectUrl: 'https://3ds.url',
    });

    await handler.execute(new CheckoutSubscriptionCommand(baseInput as any));

    expect(cardGateway.processPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 500 }),
    );
  });

  it('should use monthly price when billingPeriod is MONTHLY', async () => {
    planRepo.findOne.mockResolvedValue({ id: 'plan-123', priceAnnual: 500, priceMonthly: 50, isActive: true });
    cardGateway.processPayment.mockResolvedValue({
      code: 1, status: 'Pending', invoiceNumber: 'FAS123', message: '3ds', transactionId: '', redirectUrl: 'https://3ds.url',
    });

    const monthlyInput = { ...baseInput, billingPeriod: 'MONTHLY' };
    await handler.execute(new CheckoutSubscriptionCommand(monthlyInput as any));

    expect(cardGateway.processPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 50 }),
    );
  });

  it('should use crypto gateway when paymentMethod is CRYPTO_IN', async () => {
    planRepo.findOne.mockResolvedValue({ id: 'plan-123', priceAnnual: 150, priceMonthly: 15, isActive: true });
    cryptoGateway.processPayment.mockResolvedValue({
      code: 1, status: 'Pending', invoiceNumber: 'FAS456', message: 'wallet', transactionId: '', redirectUrl: 'https://wallet.url',
    });

    const cryptoInput = { ...baseInput, paymentMethod: 'CRYPTO_IN', cryptoCurrency: 'USDT_ERC20', cardNumber: undefined, expMonth: undefined, expYear: undefined, cvv: undefined };
    await handler.execute(new CheckoutSubscriptionCommand(cryptoInput as any));

    expect(cryptoGateway.processPayment).toHaveBeenCalled();
    expect(cardGateway.processPayment).not.toHaveBeenCalled();
  });

  it('should return invoiceNumber, status, and redirectUrl', async () => {
    planRepo.findOne.mockResolvedValue({ id: 'plan-123', priceAnnual: 500, priceMonthly: 50, isActive: true });
    cardGateway.processPayment.mockResolvedValue({
      code: 1, status: 'Pending', invoiceNumber: 'FAS789', message: 'Client did not complete 3d', transactionId: 'tx-abc', redirectUrl: 'https://3ds.example.com',
    });

    const result = await handler.execute(new CheckoutSubscriptionCommand(baseInput as any));

    expect(result.status).toBe('Pending');
    expect(result.redirectUrl).toBe('https://3ds.example.com');
    expect(result.invoiceNumber).toMatch(/^FAS/);
    expect(result.message).toBe('Client did not complete 3d');
  });
});
