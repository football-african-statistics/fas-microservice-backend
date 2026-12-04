import { Test, TestingModule } from '@nestjs/testing';
import { PaymentWebhookController } from './payment-webhook.controller';

const mockFetch = jest.fn();
global.fetch = mockFetch as any;

describe('PaymentWebhookController', () => {
  let controller: PaymentWebhookController;

  beforeEach(async () => {
    process.env.MEMBERSHIP_SERVICE_URL = 'http://localhost:3003/graphql';

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentWebhookController],
    }).compile();

    controller = module.get(PaymentWebhookController);
    jest.clearAllMocks();
  });

  const callbackBody = {
    code: 0,
    status: 'Success',
    amount: '500.00',
    currency: 'EUR',
    invoiceNumber: 'FAS1234567',
    message: 'Approved',
    transactionID: 'tx-abc-123',
  };

  it('should proxy callback to membership-service', async () => {
    mockFetch.mockResolvedValue({
      json: () => Promise.resolve({ received: true }),
    });

    const req = { ip: '192.168.1.1' };
    const result = await controller.handleCallback(callbackBody, req);

    expect(mockFetch).toHaveBeenCalledWith(
      'http://localhost:3003/payments/callback',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(callbackBody),
      }),
    );
    expect(result).toEqual({ received: true });
  });

  it('should forward the exact body from Payit', async () => {
    mockFetch.mockResolvedValue({
      json: () => Promise.resolve({ received: true }),
    });

    const failBody = { code: 1, status: 'Failed', invoiceNumber: 'FAS999' };
    await controller.handleCallback(failBody, { ip: '10.0.0.1' });

    const sentBody = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(sentBody).toEqual(failBody);
  });

  it('should strip /graphql from MEMBERSHIP_SERVICE_URL', async () => {
    mockFetch.mockResolvedValue({
      json: () => Promise.resolve({ received: true }),
    });

    await controller.handleCallback(callbackBody, { ip: '1.1.1.1' });

    const calledUrl = mockFetch.mock.calls[0][0];
    expect(calledUrl).toBe('http://localhost:3003/payments/callback');
    expect(calledUrl).not.toContain('/graphql');
  });
});
