export interface ProcessPaymentRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  amount: number;
  currency: string;
  invoiceNumber: string;
  paymentMethod: 'BASIC_CARD' | 'CRYPTO_IN';
  ip: string;
  city: string;
  state: string;
  street1: string;
  country: string;
  postalCode: string;
  returnUrl: string;
  statusUrl: string;
  // Card-specific fields
  cardNumber?: string;
  expMonth?: string;
  expYear?: string;
  cvv?: string;
}

export interface ProcessPaymentResponse {
  code: number;
  status: 'Pending' | 'Success' | 'Failed';
  amount: string;
  currency: string;
  invoiceNumber: string;
  message: string;
  transactionId: string;
  redirectUrl?: string; // 3DSUrl for card, wallet URL for crypto
}

export interface OrderStatusResponse {
  code: number;
  status: 'Success' | 'Failed';
  amount: number;
  currency: string;
  invoiceNumber: string;
  message: string;
  transactionId: string;
}

export interface RefundRequest {
  invoiceNumber: string;
  refundReason: string;
  refundAmount: number;
}

export interface RefundResponse {
  code: number;
  status: 'Success' | 'Failed';
  amount: string;
  currency: string;
  invoiceNumber: string;
  message: string;
  transactionId: string;
  refundId: string;
  refundAmount: string;
}

export interface PaymentGateway {
  processPayment(request: ProcessPaymentRequest): Promise<ProcessPaymentResponse>;
  getOrderStatus(invoiceNumber: string): Promise<OrderStatusResponse>;
  refund(request: RefundRequest): Promise<RefundResponse>;
}

export const PAYMENT_GATEWAY_CARD = 'PAYMENT_GATEWAY_CARD';
export const PAYMENT_GATEWAY_CRYPTO = 'PAYMENT_GATEWAY_CRYPTO';
