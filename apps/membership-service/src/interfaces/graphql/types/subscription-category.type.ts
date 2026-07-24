import { ObjectType, Field, ID, Int } from '@nestjs/graphql';

@ObjectType({ description: 'Subscription category grouping membership plans' })
export class SubscriptionCategoryType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Unique category code' })
  code!: string;

  @Field({ description: 'Display name for the category' })
  displayName!: string;

  @Field(() => Int, { description: 'UI sort order' })
  uiSortOrder!: number;

  @Field({ description: 'Whether the category is active' })
  isActive!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
