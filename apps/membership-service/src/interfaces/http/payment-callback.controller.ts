import { Controller, Post, Body, Logger } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailService } from '@fas/shared';
import { UserManagement, USER_MANAGEMENT } from '@domain/ports/user-management.interface';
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
    @Inject(USER_MANAGEMENT) private readonly userManagement: UserManagement,
    private readonly emailService: EmailService,
  ) {}

  @Post('callback')
  async handleCallback(@Body() body: PayitCallbackBody) {
    this.logger.log(`Payment callback received: ${JSON.stringify(body)}`);

    // Find payment by our own invoice number (present from PENDING). Fall back
    // to the gateway transaction id for idempotent retries once it's set.
    const payment = await this.paymentRepo.findOne({
      where: [
        { invoiceNumber: body.invoiceNumber },
        ...(body.transactionID ? [{ gatewayTxId: body.transactionID }] : []),
      ],
    });

    if (!payment) {
      this.logger.warn(`Payment not found for invoice: ${body.invoiceNumber}`);
      return { received: true };
    }

    if (body.code === 0 && body.status === 'Success') {
      // Validate amount matches
      const expectedAmount = Number(payment.amount).toFixed(2);
      const receivedAmount = Number(body.amount).toFixed(2);
      if (expectedAmount !== receivedAmount) {
        this.logger.warn(
          `Amount mismatch for ${body.invoiceNumber}: expected ${expectedAmount}, got ${receivedAmount}`,
        );
      }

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
          // Assign role to user (creates user if not exists) with profile data
          await this.userManagement.assignRole(subscription.userId, plan.roleCode, {
            firstName: payment.customerFirstName || '',
            lastName: payment.customerLastName || '',
            phone: payment.customerPhone || '',
            city: payment.customerCity,
            country: payment.customerCountry,
          });

          this.logger.log(
            `Subscription ${subscription.id} activated for user ${subscription.userId} → role: ${plan.roleCode}`,
          );

          // Send confirmation email
          await this.emailService.sendPaymentConfirmation(
            subscription.userId,
            plan.name,
            Number(payment.amount),
            payment.currency,
          );

          // Send welcome email for new users
          await this.emailService.sendWelcome(subscription.userId, plan.name);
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
