import { UpdateSubscriptionPlanInput } from '@interfaces/graphql/inputs/update-subscription-plan.input';

export class UpdateSubscriptionPlanCommand {
  constructor(public readonly input: UpdateSubscriptionPlanInput) {}
}
