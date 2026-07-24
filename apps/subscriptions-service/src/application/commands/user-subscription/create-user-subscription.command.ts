import { CreateUserSubscriptionInput } from '@interfaces/graphql/inputs/create-user-subscription.input';

export class CreateUserSubscriptionCommand {
  constructor(public readonly input: CreateUserSubscriptionInput) {}
}
