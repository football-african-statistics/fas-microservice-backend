import { GetPaymentStatusHandler } from "@application/queries/payment-status/handler/get-payment-status.handler";
import { GetMySubscriptionHandler } from "@application/queries/my-subscription/handler/get-my-subscription.handler";
import { GetSubscriptionCategoriesHandler } from "@application/queries/subscription-category/handler/get-subscription-categories.handler";
import { GetSubscriptionPlansHandler } from "@application/queries/subscription-plan/handler/get-subscription-plans.handler";
import { GetUserSubscriptionsHandler } from "@application/queries/user-subscription/handler/get-user-subscriptions.handler";

export const QueryHandlers = [
  GetSubscriptionCategoriesHandler,
  GetSubscriptionPlansHandler,
  GetUserSubscriptionsHandler,
  GetPaymentStatusHandler,
  GetMySubscriptionHandler,
];