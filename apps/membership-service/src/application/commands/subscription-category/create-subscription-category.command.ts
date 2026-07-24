import { CreateSubscriptionCategoryInput } from '@interfaces/graphql/inputs/create-subscription-category.input';

export class CreateSubscriptionCategoryCommand {
  constructor(public readonly input: CreateSubscriptionCategoryInput) {}
}
