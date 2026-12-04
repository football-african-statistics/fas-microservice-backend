import { UpdateCoachHistoryInput } from '@interfaces/graphql/inputs/update-coach-history.input';

export class UpdateCoachHistoryCommand {
  constructor(public readonly input: UpdateCoachHistoryInput) {}
}
