import { registerAs } from '@nestjs/config';

export default registerAs('payit', () => ({
  card: {
    baseUrl: process.env.PAYIT_CARD_BASE_URL,
    apiKey: process.env.PAYIT_CARD_API_KEY,
  },
  crypto: {
    baseUrl: process.env.PAYIT_CRYPTO_BASE_URL,
    apiKey: process.env.PAYIT_CRYPTO_API_KEY,
  },
  statusUrl: process.env.PAYIT_STATUS_URL,
  returnUrl: process.env.PAYIT_RETURN_URL,
}));
