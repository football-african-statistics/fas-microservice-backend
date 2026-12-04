import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, CurrentUser } from '@fas/shared';
import { CheckoutSubscriptionCommand } from '@application/commands/checkout/checkout-subscription.command';
import { RefundSubscriptionCommand } from '@application/commands/refund/refund-subscription.command';
import { GetPaymentStatusQuery } from '@application/queries/payment-status/get-payment-status.query';
import { GetMySubscriptionQuery } from '@application/queries/my-subscription/get-my-subscription.query';
import { CheckoutSubscriptionInput } from '@interfaces/graphql/inputs/checkout-subscription.input';
import { CheckoutResultType } from '@interfaces/graphql/types/checkout-result.type';
import { PaymentStatusType } from '@interfaces/graphql/types/payment-status.type';
import { UserSubscriptionType } from '@interfaces/graphql/types/user-subscription.type';

@Resolver()
export class PaymentResolver {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Mutation(() => CheckoutResultType, {
    name: 'subscriptionCheckout',
    description: 'Initiate a subscription payment. Public — creates user on successful payment.',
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

  @UseGuards(JwtAuthGuard)
  @Query(() => UserSubscriptionType, {
    name: 'subscriptionProfileUser',
    nullable: true,
    description: 'Get current user active subscription.',
  })
  async mySubscription(@CurrentUser() user: { email: string }) {
    return this.queryBus.execute(new GetMySubscriptionQuery(user.email));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'subscriptionRefund',
    description: 'Refund a subscription. Requires SUPER_ADMIN.',
  })
  async subscriptionRefund(
    @Args('subscriptionId', { type: () => ID }) subscriptionId: string,
    @Args('reason') reason: string,
  ): Promise<boolean> {
    const result = await this.commandBus.execute(new RefundSubscriptionCommand(subscriptionId, reason));
    return result.success;
  }
}
