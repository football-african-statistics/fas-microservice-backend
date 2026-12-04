import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RefundSubscriptionCommand } from '../refund-subscription.command';
import { PaymentGateway, PAYMENT_GATEWAY_CARD } from '@domain/ports/payment-gateway.interface';
import { UserManagement, USER_MANAGEMENT } from '@domain/ports/user-management.interface';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { SubscriptionPaymentOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-payment.orm-entity';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';

@CommandHandler(RefundSubscriptionCommand)
export class RefundSubscriptionHandler implements ICommandHandler<RefundSubscriptionCommand> {
  constructor(
    @Inject(PAYMENT_GATEWAY_CARD) private readonly cardGateway: PaymentGateway,
    @Inject(USER_MANAGEMENT) private readonly userManagement: UserManagement,
    @InjectRepository(UserSubscriptionOrmEntity)
    private readonly subscriptionRepo: Repository<UserSubscriptionOrmEntity>,
    @InjectRepository(SubscriptionPaymentOrmEntity)
    private readonly paymentRepo: Repository<SubscriptionPaymentOrmEntity>,
    @InjectRepository(SubscriptionPlanOrmEntity)
    private readonly planRepo: Repository<SubscriptionPlanOrmEntity>,
  ) {}

  async execute(command: RefundSubscriptionCommand) {
    const { subscriptionId, reason } = command;

    const subscription = await this.subscriptionRepo.findOne({ where: { id: subscriptionId } });
    if (!subscription) throw new NotFoundException('Subscription not found');
    if (subscription.status !== 'ACTIVE')
      throw new BadRequestException('Only active subscriptions can be refunded');

    const payment = await this.paymentRepo.findOne({
      where: { subscriptionId, paymentStatus: 'COMPLETED' },
      order: { createdAt: 'DESC' },
    });
    if (!payment) throw new NotFoundException('No completed payment found for this subscription');

    // Only card payments can be refunded
    if (payment.paymentGateway !== 'PAYIT_CARD') {
      throw new BadRequestException('Refunds are only supported for card payments');
    }

    // A completed payment must carry the gateway transaction id (set on callback).
    if (!payment.gatewayTxId) {
      throw new BadRequestException('Payment has no gateway transaction id to refund');
    }

    // Call Payit refund API
    const result = await this.cardGateway.refund({
      invoiceNumber: payment.gatewayTxId,
      refundReason: reason,
      refundAmount: Number(payment.amount),
    });

    if (result.code !== 0) {
      throw new BadRequestException(`Refund failed: ${result.message}`);
    }

    // Update statuses
    payment.paymentStatus = 'REFUNDED';
    await this.paymentRepo.save(payment);

    subscription.status = 'REFUNDED';
    await this.subscriptionRepo.save(subscription);

    // Remove role
    const plan = await this.planRepo.findOne({ where: { id: subscription.planId } });
    if (plan) {
      await this.userManagement.removeRole(subscription.userId, plan.roleCode);
    }

    return { success: true, refundId: result.refundId, amount: result.refundAmount };
  }
}
