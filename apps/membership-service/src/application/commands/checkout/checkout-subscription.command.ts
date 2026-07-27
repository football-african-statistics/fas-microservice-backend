import { CheckoutSubscriptionInput } from '@interfaces/graphql/inputs/checkout-subscription.input';

export class CheckoutSubscriptionCommand {
  constructor(public readonly input: CheckoutSubscriptionInput) {}
}
