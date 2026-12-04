import { SubscriptionCategoryResolver } from './subscription-category.resolver';
import { SubscriptionPlanResolver } from './subscription-plan.resolver';
import { UserSubscriptionResolver } from './user-subscription.resolver';
import { PaymentResolver } from './payment.resolver';

export const Resolvers = [
  SubscriptionCategoryResolver,
  SubscriptionPlanResolver,
  UserSubscriptionResolver,
  PaymentResolver,
];
