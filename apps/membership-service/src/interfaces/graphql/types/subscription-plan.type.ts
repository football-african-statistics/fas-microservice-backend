import { ObjectType, Field, ID, Float } from '@nestjs/graphql';
import { SubscriptionCategoryType } from './subscription-category.type';

@ObjectType({ description: 'Membership subscription plan' })
export class SubscriptionPlanType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'Category ID' })
  categoryId!: string;

  @Field(() => SubscriptionCategoryType, { nullable: true, description: 'Plan category' })
  category?: SubscriptionCategoryType;

  @Field({ description: 'Unique plan code' })
  code!: string;

  @Field({ description: 'Plan display name' })
  name!: string;

  @Field(() => Float, { description: 'Annual price in EUR' })
  priceAnnual!: number;

  @Field(() => Float, { description: 'Monthly price in EUR' })
  priceMonthly!: number;

  @Field({ description: 'Whether the plan requires KYC verification' })
  requiresVerification!: boolean;

  @Field({ description: 'Whether the plan grants contact access' })
  hasContactAccess!: boolean;

  @Field({ description: 'Whether the plan grants transfer data access' })
  hasTransferAccess!: boolean;

  @Field({ description: 'Whether the plan is active' })
  isActive!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;
}
