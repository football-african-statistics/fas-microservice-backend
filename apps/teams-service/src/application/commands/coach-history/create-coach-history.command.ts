import { CreateCoachHistoryInput } from '@interfaces/graphql/inputs/create-coach-history.input';

export class CreateCoachHistoryCommand {
  constructor(public readonly input: CreateCoachHistoryInput) {}
}
