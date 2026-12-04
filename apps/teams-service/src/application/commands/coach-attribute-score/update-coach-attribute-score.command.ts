import { UpdateCoachAttributeScoreInput } from "@interfaces/graphql/inputs/update-coach-attribute-score.input";

export class UpdateCoachAttributeScoreCommand {
  constructor(
    public readonly input: UpdateCoachAttributeScoreInput
  ) { }
}
