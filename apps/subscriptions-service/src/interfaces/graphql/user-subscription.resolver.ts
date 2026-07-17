import { Resolver, Query, Args, Mutation, ID, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';
import { UserSubscriptionType } from './types/user-subscription.type';
import { GetUserSubscriptionsQuery } from '../../application/queries/user-subscription/get-user-subscriptions.query';
import { CreateUserSubscriptionCommand } from '../../application/commands/user-subscription/create-user-subscription.command';
import { CreateUserSubscriptionInput } from './inputs/create-user-subscription.input';

@ObjectType()
class UserSubscriptionsResponse extends Paginated(UserSubscriptionType) {}

@Resolver(() => UserSubscriptionType)
export class UserSubscriptionResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => UserSubscriptionsResponse, {
    name: 'userSubscriptions',
    description: 'List subscriptions for a user (paginated)',
  })
  async getUserSubscriptions(
    @Args('userId', { type: () => ID }) userId: string,
    @Args() { page, limit }: PaginationArgs,
  ) {
    return this.queryBus.execute(new GetUserSubscriptionsQuery(userId, page, limit));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => UserSubscriptionType, {
    name: 'userSubscriptionCreate',
    description: 'Create a user subscription. Requires SUPER_ADMIN.',
  })
  async subscriptionCreate(@Args('input') input: CreateUserSubscriptionInput) {
    return this.commandBus.execute(
      new CreateUserSubscriptionCommand(
        input.userId,
        input.planId,
        input.startDate,
        input.endDate,
        input.autoRenew,
      ),
    );
  }
}
