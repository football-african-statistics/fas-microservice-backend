import { Resolver, Query, Args, Mutation, ObjectType } from '@nestjs/graphql';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard, RolesGuard, Roles, Paginated, PaginationArgs } from '@fas/shared';
import { SubscriptionCategoryType } from './types/subscription-category.type';
import { GetSubscriptionCategoriesQuery } from '../../application/queries/subscription-category/get-subscription-categories.query';
import { CreateSubscriptionCategoryCommand } from '../../application/commands/subscription-category/create-subscription-category.command';
import { CreateSubscriptionCategoryInput } from './inputs/create-subscription-category.input';

@ObjectType()
class SubscriptionCategoriesResponse extends Paginated(SubscriptionCategoryType) {}

@Resolver(() => SubscriptionCategoryType)
export class SubscriptionCategoryResolver {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Query(() => SubscriptionCategoriesResponse, {
    name: 'subscriptionCategories',
    description: 'List all subscription categories (paginated)',
  })
  async getCategories(@Args() { page, limit }: PaginationArgs) {
    return this.queryBus.execute(new GetSubscriptionCategoriesQuery(page, limit));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Mutation(() => SubscriptionCategoryType, {
    name: 'subscriptionCategoryCreate',
    description: 'Create a subscription category. Requires SUPER_ADMIN.',
  })
  async categoryCreate(@Args('input') input: CreateSubscriptionCategoryInput) {
    return this.commandBus.execute(
      new CreateSubscriptionCategoryCommand(input.code, input.displayName, input.uiSortOrder, input.isActive),
    );
  }
}
