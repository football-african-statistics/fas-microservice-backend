import { Controller, Post, Body, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailService } from '@fas/shared';
import { SubscriptionPaymentOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-payment.orm-entity';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';

interface PayitCallbackBody {
  code: number;
  status: 'Success' | 'Failed';
  amount: string;
  currency: string;
  invoiceNumber: string;
  message: string;
  transactionID?: string;
  Statement_Descriptor?: string;
}

@Controller('payments')
export class PaymentCallbackController {
  private readonly logger = new Logger(PaymentCallbackController.name);

  constructor(
    @InjectRepository(SubscriptionPaymentOrmEntity)
    private readonly paymentRepo: Repository<SubscriptionPaymentOrmEntity>,
    @InjectRepository(UserSubscriptionOrmEntity)
    private readonly subscriptionRepo: Repository<UserSubscriptionOrmEntity>,
    @InjectRepository(SubscriptionPlanOrmEntity)
    private readonly planRepo: Repository<SubscriptionPlanOrmEntity>,
    private readonly emailService: EmailService,
  ) {}

  @Post('callback')
  async handleCallback(@Body() body: PayitCallbackBody) {
    this.logger.log(`Payment callback received: ${JSON.stringify(body)}`);

    // Find payment by invoice number (stored as gatewayTxId initially)
    const payment = await this.paymentRepo.findOne({
      where: [
        { gatewayTxId: body.invoiceNumber },
        { gatewayTxId: body.transactionID || '' },
      ],
    });

    if (!payment) {
      this.logger.warn(`Payment not found for invoice: ${body.invoiceNumber}`);
      return { received: true };
    }

    if (body.code === 0 && body.status === 'Success') {
      // Payment successful
      payment.paymentStatus = 'COMPLETED';
      payment.gatewayTxId = body.transactionID || payment.gatewayTxId;
      await this.paymentRepo.save(payment);

      // Activate subscription
      const subscription = await this.subscriptionRepo.findOne({
        where: { id: payment.subscriptionId },
      });

      if (subscription) {
        subscription.status = 'ACTIVE';
        await this.subscriptionRepo.save(subscription);

        // Get plan to know which role to assign
        const plan = await this.planRepo.findOne({ where: { id: subscription.planId } });
        if (plan) {
          this.logger.log(
            `Subscription ${subscription.id} activated for user ${subscription.userId} → role: ${plan.roleCode}`,
          );

          // Send confirmation email
          await this.emailService.sendPaymentConfirmation(
            subscription.userId, // email used as userId
            plan.name,
            Number(payment.amount),
            payment.currency,
          );

          // Send welcome email for new users
          await this.emailService.sendWelcome(subscription.userId, plan.name);

          // TODO: Create user in auth-service and assign role
        }
      }
    } else {
      // Payment failed
      payment.paymentStatus = 'FAILED';
      await this.paymentRepo.save(payment);

      const subscription = await this.subscriptionRepo.findOne({
        where: { id: payment.subscriptionId },
      });

      if (subscription) {
        subscription.status = 'PAYMENT_FAILED';
        await this.subscriptionRepo.save(subscription);
      }
    }

    return { received: true };
  }
}
