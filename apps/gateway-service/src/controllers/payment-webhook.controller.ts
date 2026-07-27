import { Controller, Post, Body, Req, Logger } from '@nestjs/common';

@Controller('payments')
export class PaymentWebhookController {
  private readonly logger = new Logger(PaymentWebhookController.name);
  private readonly membershipUrl =
    process.env.MEMBERSHIP_SERVICE_URL?.replace('/graphql', '') ?? 'http://localhost:3003';

  @Post('callback')
  async handleCallback(@Body() body: any, @Req() req: any) {
    this.logger.log(`Payment webhook received from ${req.ip}`);

    const response = await fetch(`${this.membershipUrl}/payments/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const result = await response.json();
    return result;
  }
}
