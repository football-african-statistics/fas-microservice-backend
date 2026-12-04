import { CheckoutSubscriptionHandler } from '@application/commands/checkout/handler/checkout-subscription.handler';
import { RefundSubscriptionHandler } from '@application/commands/refund/handler/refund-subscription.handler';
import { CreateSubscriptionCategoryHandler } from '@application/commands/subscription-category/handler/create-subscription-category.handler';
import { UpdateSubscriptionCategoryHandler } from '@application/commands/subscription-category/handler/update-subscription-category.handler';
import { DeleteSubscriptionCategoryHandler } from '@application/commands/subscription-category/handler/delete-subscription-category.handler';
import { CreateSubscriptionPlanHandler } from '@application/commands/subscription-plan/handler/create-subscription-plan.handler';
import { UpdateSubscriptionPlanHandler } from '@application/commands/subscription-plan/handler/update-subscription-plan.handler';
import { DeleteSubscriptionPlanHandler } from '@application/commands/subscription-plan/handler/delete-subscription-plan.handler';
import { CreateUserSubscriptionHandler } from '@application/commands/user-subscription/handler/create-user-subscription.handler';

export const CommandHandlers = [
  CreateSubscriptionCategoryHandler,
  UpdateSubscriptionCategoryHandler,
  DeleteSubscriptionCategoryHandler,
  CreateSubscriptionPlanHandler,
  UpdateSubscriptionPlanHandler,
  DeleteSubscriptionPlanHandler,
  CreateUserSubscriptionHandler,
  CheckoutSubscriptionHandler,
  RefundSubscriptionHandler,
];
