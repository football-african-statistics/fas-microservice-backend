import { ConfigService } from '@nestjs/config';
import { PayitCardAdapter } from './payit-card.adapter';

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch as any;

describe('PayitCardAdapter', () => {
  let adapter: PayitCardAdapter;

  beforeEach(() => {
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'payit.card.baseUrl') return 'https://api.payit.test/clients/fas';
        if (key === 'payit.card.apiKey') return 'test-api-key';
        return '';
      }),
    } as unknown as ConfigService;

    adapter = new PayitCardAdapter(config);
    jest.clearAllMocks();
  });

  describe('processPayment', () => {
    it('should call correct URL with POST method', async () => {
      mockFetch.mockResolvedValue({
        json: () => Promise.resolve({ code: 1, status: 'Pending', amount: '500.00', currency: 'EUR', invoiceNumber: 'FAS123', message: '3ds', transactionId: '', '3DSUrl': 'https://3ds.url' }),
      });

      await adapter.processPayment({
        firstName: 'Kemi', lastName: 'Nkono', email: 'k@t.com', phone: '123',
        amount: 500, currency: 'EUR', invoiceNumber: 'FAS123',
        paymentMethod: 'BASIC_CARD', ip: '1.1.1.1',
        city: 'Douala', state: 'LT', street1: 'Rue', country: 'CM', postalCode: '00237',
        returnUrl: 'https://return.url', statusUrl: 'https://status.url',
        cardNumber: '4000000000000002', expMonth: '12', expYear: '2032', cvv: '134',
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.payit.test/clients/fas/process_payment.php',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('should include Authorization header', async () => {
      mockFetch.mockResolvedValue({
        json: () => Promise.resolve({ code: 1, status: 'Pending' }),
      });

      await adapter.processPayment({
        firstName: 'A', lastName: 'B', email: 'a@b.com', phone: '1',
        amount: 10, currency: 'EUR', invoiceNumber: 'FAS1',
        paymentMethod: 'BASIC_CARD', ip: '1.1.1.1',
        city: 'C', state: 'S', street1: 'St', country: 'US', postalCode: '12345',
        returnUrl: 'https://r.url', statusUrl: 'https://s.url',
      });

      const callArgs = mockFetch.mock.calls[0][1];
      expect(callArgs.headers.Authorization).toBe('test-api-key');
    });

    it('should return redirectUrl from 3DSUrl field', async () => {
      mockFetch.mockResolvedValue({
        json: () => Promise.resolve({
          code: 1, status: 'Pending', amount: '10.00', currency: 'EUR',
          invoiceNumber: 'FAS1', message: 'msg', transactionId: '',
          '3DSUrl': 'https://3ds.example.com/verify',
        }),
      });

      const result = await adapter.processPayment({
        firstName: 'A', lastName: 'B', email: 'a@b.com', phone: '1',
        amount: 10, currency: 'EUR', invoiceNumber: 'FAS1',
        paymentMethod: 'BASIC_CARD', ip: '1.1.1.1',
        city: 'C', state: 'S', street1: 'St', country: 'US', postalCode: '12345',
        returnUrl: 'https://r.url', statusUrl: 'https://s.url',
      });

      expect(result.redirectUrl).toBe('https://3ds.example.com/verify');
      expect(result.status).toBe('Pending');
    });
  });

  describe('getOrderStatus', () => {
    it('should call get_order_status endpoint', async () => {
      mockFetch.mockResolvedValue({
        json: () => Promise.resolve({ code: 0, status: 'Success', amount: 500, currency: 'EUR', invoiceNumber: 'FAS123', message: 'ok', transactionID: 'tx-1' }),
      });

      const result = await adapter.getOrderStatus('FAS123');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.payit.test/clients/fas/get_order_status.php',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(result.status).toBe('Success');
      expect(result.transactionId).toBe('tx-1');
    });
  });

  describe('refund', () => {
    it('should call process_refund endpoint', async () => {
      mockFetch.mockResolvedValue({
        json: () => Promise.resolve({ code: 0, status: 'Success', amount: '500.00', currency: 'EUR', invoiceNumber: 'FAS123', message: 'ok', transactionID: 'tx-1', refundID: 'R1', refundAmount: '500.00' }),
      });

      const result = await adapter.refund({ invoiceNumber: 'FAS123', refundReason: 'test', refundAmount: 500 });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.payit.test/clients/fas/process_refund.php',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(result.status).toBe('Success');
      expect(result.refundId).toBe('R1');
    });
  });
});
