import { Resolver, Query, Mutation, Args } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles } from '@fas/shared';
import { CheckoutSubscriptionCommand } from '@application/commands/checkout/checkout-subscription.command';
import { GetPaymentStatusQuery } from '@application/queries/payment-status/get-payment-status.query';
import { CheckoutSubscriptionInput } from '@interfaces/graphql/inputs/checkout-subscription.input';
import { CheckoutResultType } from '@interfaces/graphql/types/checkout-result.type';
import { PaymentStatusType } from '@interfaces/graphql/types/payment-status.type';
import { CurrentUser } from '@fas/shared';

@Resolver()
export class PaymentResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'PREMIUM', 'CLUB_ADMIN', 'COACH', 'REFEREE', 'PUBLIC')
  @Mutation(() => CheckoutResultType, {
    name: 'subscriptionCheckout',
    description: 'Initiate a subscription payment. Returns redirect URL for 3DS/crypto.',
  })
  async subscriptionCheckout(
    @Args('input') input: CheckoutSubscriptionInput,
    @CurrentUser() user: { sub: string },
  ) {
    return this.commandBus.execute(new CheckoutSubscriptionCommand(user.sub, input));
  }

  @UseGuards(JwtAuthGuard)
  @Query(() => PaymentStatusType, {
    name: 'paymentStatus',
    description: 'Check payment status by invoice number (polling fallback).',
  })
  async paymentStatus(@Args('invoiceNumber') invoiceNumber: string) {
    return this.queryBus.execute(new GetPaymentStatusQuery(invoiceNumber));
  }
}
