import { Resolver, Query, Args, Mutation, ObjectType, ID } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';
import { SubscriptionPlanType } from '@interfaces/graphql/types/subscription-plan.type';
import { GetSubscriptionPlansQuery } from '@application/queries/subscription-plan/get-subscription-plans.query';
import { CreateSubscriptionPlanCommand } from '@application/commands/subscription-plan/create-subscription-plan.command';
import { UpdateSubscriptionPlanCommand } from '@application/commands/subscription-plan/update-subscription-plan.command';
import { DeleteSubscriptionPlanCommand } from '@application/commands/subscription-plan/delete-subscription-plan.command';
import { CreateSubscriptionPlanInput } from '@interfaces/graphql/inputs/create-subscription-plan.input';
import { UpdateSubscriptionPlanInput } from '@interfaces/graphql/inputs/update-subscription-plan.input';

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
    description: 'List all active subscription plans',
  })
  async getPlans(@Args() pagination: PaginationArgs) {
    return this.queryBus.execute(Object.assign(new GetSubscriptionPlansQuery(), pagination));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => SubscriptionPlanType, {
    name: 'subscriptionPlanCreate',
    description: 'Create a subscription plan. Requires SUPER_ADMIN.',
  })
  async planCreate(@Args('input') input: CreateSubscriptionPlanInput) {
    return this.commandBus.execute(new CreateSubscriptionPlanCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => SubscriptionPlanType, {
    name: 'subscriptionPlanUpdate',
    description: 'Update a plan (price, flags, or activate/deactivate). Requires SUPER_ADMIN.',
  })
  async planUpdate(@Args('input') input: UpdateSubscriptionPlanInput) {
    return this.commandBus.execute(new UpdateSubscriptionPlanCommand(input));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => Boolean, {
    name: 'subscriptionPlanDelete',
    description: 'Delete a subscription plan. Requires SUPER_ADMIN.',
  })
  async planDelete(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    return this.commandBus.execute(new DeleteSubscriptionPlanCommand(id));
  }
}
