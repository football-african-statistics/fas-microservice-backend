import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { CheckoutSubscriptionCommand } from '@application/commands/checkout/checkout-subscription.command';
import { GetPaymentStatusQuery } from '@application/queries/payment-status/get-payment-status.query';
import { CheckoutSubscriptionInput } from '@interfaces/graphql/inputs/checkout-subscription.input';
import { CheckoutResultType } from '@interfaces/graphql/types/checkout-result.type';
import { PaymentStatusType } from '@interfaces/graphql/types/payment-status.type';

@Resolver()
export class PaymentResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Mutation(() => CheckoutResultType, {
    name: 'subscriptionCheckout',
    description: 'Initiate a subscription payment. Public endpoint — creates user on successful payment.',
  })
  async subscriptionCheckout(@Args('input') input: CheckoutSubscriptionInput) {
    return this.commandBus.execute(new CheckoutSubscriptionCommand(input));
  }

  @Query(() => PaymentStatusType, {
    name: 'paymentStatus',
    description: 'Check payment status by invoice number (polling).',
  })
  async paymentStatus(@Args('invoiceNumber') invoiceNumber: string) {
    return this.queryBus.execute(new GetPaymentStatusQuery(invoiceNumber));
  }
}
