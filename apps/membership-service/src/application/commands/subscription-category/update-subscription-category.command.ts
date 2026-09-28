import { UpdateSubscriptionCategoryInput } from '@interfaces/graphql/inputs/update-subscription-category.input';

export class UpdateSubscriptionCategoryCommand {
  constructor(public readonly input: UpdateSubscriptionCategoryInput) {}
}
