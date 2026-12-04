import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import {
  PaymentGateway,
  ProcessPaymentRequest,
  ProcessPaymentResponse,
  OrderStatusResponse,
  RefundRequest,
  RefundResponse,
} from '@domain/ports/payment-gateway.interface';

@Injectable()
export class PayitCryptoAdapter implements PaymentGateway {
  private readonly logger = new Logger(PayitCryptoAdapter.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = this.config.get<string>('payit.crypto.baseUrl')!;
    this.apiKey = this.config.get<string>('payit.crypto.apiKey')!;
  }

  async processPayment(request: ProcessPaymentRequest): Promise<ProcessPaymentResponse> {
    const body = {
      firstName: request.firstName,
      lastName: request.lastName,
      invoiceNumber: request.invoiceNumber,
      paymentMethod: 'CRYPTO_IN',
      email: request.email,
      currency: request.currency,
      phone: request.phone,
      city: request.city,
      state: request.state,
      street1: request.street1,
      country: request.country,
      postal_code: request.postalCode,
      ip: request.ip,
      return_url: request.returnUrl,
      status_url: request.statusUrl,
    };

    const { data } = await axios.post(`${this.baseUrl}/process_payment.php`, body, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    this.logger.debug(`Payit crypto response: ${JSON.stringify(data)}`);

    return {
      code: data.code,
      status: data.status,
      amount: data.amount || '0',
      currency: data.currency,
      invoiceNumber: data.invoiceNumber,
      message: data.message,
      transactionId: data.transactionId || data.transactionID || '',
      redirectUrl: data['3DSUrl'] || undefined,
    };
  }

  async getOrderStatus(invoiceNumber: string): Promise<OrderStatusResponse> {
    const { data } = await axios.post(`${this.baseUrl}/get_order_status.php`, { invoiceNumber }, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    return {
      code: data.code,
      status: data.status,
      amount: data.amount,
      currency: data.currency,
      invoiceNumber: data.invoiceNumber,
      message: data.message,
      transactionId: data.transactionID || '',
    };
  }

  async refund(_request: RefundRequest): Promise<RefundResponse> {
    throw new Error('Refund not supported for crypto payments');
  }
}
