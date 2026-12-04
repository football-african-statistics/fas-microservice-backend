import { ObjectType, Field, ID } from '@nestjs/graphql';
import { SubscriptionPlanType } from './subscription-plan.type';

@ObjectType({ description: 'User subscription instance' })
export class UserSubscriptionType {
  @Field(() => ID)
  id!: string;

  @Field({ description: 'User ID (from auth-service)' })
  userId!: string;

  @Field({ description: 'Plan ID' })
  planId!: string;

  @Field(() => SubscriptionPlanType, { nullable: true, description: 'Associated plan' })
  plan?: SubscriptionPlanType;

  @Field({ description: 'Subscription status (PENDING_APPROVAL, ACTIVE, EXPIRED, CANCELLED)' })
  status!: string;

  @Field({ description: 'Subscription start date' })
  startDate!: Date;

  @Field({ description: 'Subscription end date' })
  endDate!: Date;

  @Field({ description: 'Whether auto-renewal is enabled' })
  autoRenew!: boolean;

  @Field({ description: 'Creation date' })
  createdAt!: Date;

  @Field({ description: 'Last update date' })
  updatedAt!: Date;
}
