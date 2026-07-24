import { CreateCoachInput } from '@interfaces/graphql/inputs/create-coach.input';

export class CreateCoachCommand {
  constructor(public readonly input: CreateCoachInput) {}
}
