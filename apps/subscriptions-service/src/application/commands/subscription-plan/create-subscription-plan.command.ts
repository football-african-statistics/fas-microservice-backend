import { CreateSubscriptionPlanInput } from '@interfaces/graphql/inputs/create-subscription-plan.input';

export class CreateSubscriptionPlanCommand {
  constructor(public readonly input: CreateSubscriptionPlanInput) {}
}
