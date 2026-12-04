import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { GetPaymentStatusQuery } from '../get-payment-status.query';
import { SubscriptionPaymentOrmEntity } from '@infrastructure/persistence/postgres/entities/subscription-payment.orm-entity';

@QueryHandler(GetPaymentStatusQuery)
export class GetPaymentStatusHandler implements IQueryHandler<GetPaymentStatusQuery> {
  constructor(
    @InjectRepository(SubscriptionPaymentOrmEntity)
    private readonly paymentRepo: Repository<SubscriptionPaymentOrmEntity>,
  ) {}

  async execute(query: GetPaymentStatusQuery) {
    const payment = await this.paymentRepo.findOne({
      where: { invoiceNumber: query.invoiceNumber },
      relations: ['subscription'],
    });

    if (!payment) throw new NotFoundException(`Payment not found: ${query.invoiceNumber}`);

    return {
      invoiceNumber: query.invoiceNumber,
      paymentStatus: payment.paymentStatus,
      subscriptionStatus: payment.subscription?.status || 'UNKNOWN',
      amount: payment.amount,
      currency: payment.currency,
      paymentDate: payment.paymentDate,
    };
  }
}
