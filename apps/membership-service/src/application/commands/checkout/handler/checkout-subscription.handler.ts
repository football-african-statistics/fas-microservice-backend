import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { CheckoutSubscriptionCommand } from '../checkout-subscription.command';
import {
  PaymentGateway,
  PAYMENT_GATEWAY_CARD,
  PAYMENT_GATEWAY_CRYPTO,
} from '@domain/ports/payment-gateway.interface';
import { SubscriptionPlanOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-plan.orm-entity';
import { UserSubscriptionOrmEntity } from '@infrastructure/persistence/postgres/entities/user-subscription.orm-entity';
import { SubscriptionPaymentOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-payment.orm-entity';

@CommandHandler(CheckoutSubscriptionCommand)
export class CheckoutSubscriptionHandler implements ICommandHandler<CheckoutSubscriptionCommand> {
  constructor(
    @Inject(PAYMENT_GATEWAY_CARD) private readonly cardGateway: PaymentGateway,
    @Inject(PAYMENT_GATEWAY_CRYPTO) private readonly cryptoGateway: PaymentGateway,
    @InjectRepository(SubscriptionPlanOrmEntity)
    private readonly planRepo: Repository<SubscriptionPlanOrmEntity>,
    @InjectRepository(UserSubscriptionOrmEntity)
    private readonly subscriptionRepo: Repository<UserSubscriptionOrmEntity>,
    @InjectRepository(SubscriptionPaymentOrmEntity)
    private readonly paymentRepo: Repository<SubscriptionPaymentOrmEntity>,
    private readonly config: ConfigService,
  ) {}

  async execute(command: CheckoutSubscriptionCommand) {
    const { input } = command;

    try {
      // 1. Validate plan exists
      const plan = await this.planRepo.findOne({ where: { id: input.planId, isActive: true } });
      if (!plan) throw new BadRequestException('Plan not found or inactive');

      // 2. Generate invoice number (min 7 chars)
      const invoiceNumber = this.generateInvoiceNumber();

      // 3. Create pending subscription (use email as userId until user is created on payment success)
      const isAnnual = input.billingPeriod === 'ANNUAL';
      const now = new Date();
      const endDate = new Date(now);
      if (isAnnual) {
        endDate.setFullYear(endDate.getFullYear() + 1);
      } else {
        endDate.setMonth(endDate.getMonth() + 1);
      }

      const subscription = this.subscriptionRepo.create({
        userId: input.email,
        planId: plan.id,
        status: 'PENDING_PAYMENT',
        startDate: now,
        endDate,
        autoRenew: !isAnnual,
      });
      await this.subscriptionRepo.save(subscription);

      // 4. Determine gateway and currency
      const isCard = input.paymentMethod === 'BASIC_CARD';
      const gateway = isCard ? this.cardGateway : this.cryptoGateway;
      const currency = isCard ? 'EUR' : input.cryptoCurrency || 'USDT_ERC20';
      const amount = isAnnual
        ? Number(plan.priceAnnual)
        : Number(plan.priceMonthly ?? plan.priceAnnual);

      // 5. Create pending payment record
      const payment = this.paymentRepo.create({
        subscriptionId: subscription.id,
        amount,
        currency,
        paymentGateway: isCard ? 'PAYIT_CARD' : 'PAYIT_CRYPTO',
        invoiceNumber,
        gatewayTxId: undefined, // se completa al confirmar el pago (callback)
        paymentStatus: 'PENDING',
        customerFirstName: input.firstName,
        customerLastName: input.lastName,
        customerPhone: input.phone,
        customerCity: input.city,
        customerCountry: input.country,
      });
      await this.paymentRepo.save(payment);

      // 6. Call Payit API
      const statusUrl = this.config.get<string>('payit.statusUrl')!;
      const returnUrl = this.config.get<string>('payit.returnUrl')!;

      const result = await gateway.processPayment({
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        phone: input.phone,
        amount,
        currency,
        invoiceNumber,
        paymentMethod: isCard ? 'BASIC_CARD' : 'CRYPTO_IN',
        ip: input.ip,
        city: input.city,
        state: input.state,
        street1: input.street1,
        country: input.country,
        postalCode: input.postalCode,
        returnUrl,
        statusUrl,
        cardNumber: input.cardNumber,
        expMonth: input.expMonth,
        expYear: input.expYear,
        cvv: input.cvv,
      });

      // 7. Update payment with transaction info
      if (result.transactionId) {
        payment.gatewayTxId = result.transactionId;
        await this.paymentRepo.save(payment);
      }

      console.log('[CheckoutHandler] Payit result:', JSON.stringify(result));

      return {
        invoiceNumber,
        status: result.status,
        redirectUrl: result.redirectUrl,
        message: result.message,
      };
    } catch (error: any) {
      console.error(
        '[CheckoutHandler] ERROR:',
        error.message,
        error.stack?.split('\n').slice(0, 3).join('\n'),
      );
      throw error;
    }
  }

  private generateInvoiceNumber(): string {
    const timestamp = Date.now().toString().slice(-7);
    const random = Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, '0');
    return `FAS${timestamp}${random}`;
  }
}
