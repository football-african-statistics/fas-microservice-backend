import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PaymentGateway,
  ProcessPaymentRequest,
  ProcessPaymentResponse,
  OrderStatusResponse,
  RefundRequest,
  RefundResponse,
} from '@domain/ports/payment-gateway.interface';

@Injectable()
export class PayitCardAdapter implements PaymentGateway {
  private readonly logger: Logger = new Logger(PayitCardAdapter.name)
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(private readonly config: ConfigService) {
    this.baseUrl = this.config.get<string>('payit.card.baseUrl')!;
    this.apiKey = this.config.get<string>('payit.card.apiKey')!;
  }

  async processPayment(request: ProcessPaymentRequest): Promise<ProcessPaymentResponse> {
    const body = {
      firstName: request.firstName,
      lastName: request.lastName,
      amount: request.amount.toFixed(2),
      invoiceNumber: request.invoiceNumber,
      paymentMethod: 'BASIC_CARD',
      cardNumber: request.cardNumber,
      expMonth: request.expMonth,
      expYear: request.expYear,
      cvv: request.cvv,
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

    const response = await fetch(`${this.baseUrl}/process_payment.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    this.logger.debug(data)

    return {
      code: data.code,
      status: data.status,
      amount: data.amount,
      currency: data.currency,
      invoiceNumber: data.invoiceNumber,
      message: data.message,
      transactionId: data.transactionId || data.transactionID || '',
      redirectUrl: data['3DSUrl'] || undefined,
    };
  }

  async getOrderStatus(invoiceNumber: string): Promise<OrderStatusResponse> {
    const response = await fetch(`${this.baseUrl}/get_order_status.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: this.apiKey,
      },
      body: JSON.stringify({ invoiceNumber }),
    });

    const data = await response.json();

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

  async refund(request: RefundRequest): Promise<RefundResponse> {
    const response = await fetch(`${this.baseUrl}/process_refund.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: this.apiKey,
      },
      body: JSON.stringify({
        invoiceNumber: request.invoiceNumber,
        refundReason: request.refundReason,
        refundAmount: request.refundAmount.toFixed(2),
      }),
    });

    const data = await response.json();

    return {
      code: data.code,
      status: data.status,
      amount: data.amount,
      currency: data.currency,
      invoiceNumber: data.invoiceNumber,
      message: data.message,
      transactionId: data.transactionID || '',
      refundId: data.refundID || '',
      refundAmount: data.refundAmount,
    };
  }
}
