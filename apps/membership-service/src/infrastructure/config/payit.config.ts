import { registerAs } from '@nestjs/config';

export default registerAs('payit', () => ({
  card: {
    baseUrl: process.env.PAYIT_CARD_BASE_URL || 'https://www.payit123.com/clients/football african statistics',
    apiKey: process.env.PAYIT_CARD_API_KEY || '',
  },
  crypto: {
    baseUrl: process.env.PAYIT_CRYPTO_BASE_URL || 'https://www.payit123.com/clients/football_african_statistics_crypto',
    apiKey: process.env.PAYIT_CRYPTO_API_KEY || '',
  },
  statusUrl: process.env.PAYIT_STATUS_URL || 'https://api.fas-platform.com/membership/payments/callback',
  returnUrl: process.env.PAYIT_RETURN_URL || 'https://app.fas-platform.com/payment/result',
}));
