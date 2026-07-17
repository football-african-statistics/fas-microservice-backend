import { Resolver, Query, Args, Mutation, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';
import { SubscriptionPlanType } from './types/subscription-plan.type';
import { GetSubscriptionPlansQuery } from '../../application/queries/subscription-plan/get-subscription-plans.query';
import { CreateSubscriptionPlanCommand } from '../../application/commands/subscription-plan/create-subscription-plan.command';
import { CreateSubscriptionPlanInput } from './inputs/create-subscription-plan.input';

@ObjectType()
class SubscriptionPlansResponse extends Paginated(SubscriptionPlanType) {}

@Resolver(() => SubscriptionPlanType)
export class SubscriptionPlanResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => SubscriptionPlansResponse, {
    name: 'subscriptionPlans',
    description: 'List all active subscription plans (paginated)',
  })
  async getPlans(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetSubscriptionPlansQuery(page, limit));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => SubscriptionPlanType, {
    name: 'subscriptionPlanCreate',
    description: 'Create a subscription plan. Requires SUPER_ADMIN.',
  })
  async planCreate(@Args('input') input: CreateSubscriptionPlanInput) {
    return this.commandBus.execute(
      new CreateSubscriptionPlanCommand(
        input.categoryId,
        input.code,
        input.name,
        input.priceAnnual,
        input.requiresVerification,
        input.hasContactAccess,
        input.hasTransferAccess,
      ),
    );
  }
}
