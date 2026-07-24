import { CheckoutSubscriptionInput } from '@interfaces/graphql/inputs/checkout-subscription.input';

export class CheckoutSubscriptionCommand {
  constructor(
    public readonly userId: string,
    public readonly input: CheckoutSubscriptionInput,
  ) {}
}
