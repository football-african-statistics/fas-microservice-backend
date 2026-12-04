import { CreateCoachAttributeScoreInput } from '@interfaces/graphql/inputs/create-coach-attribute-score.input';

export class CreateCoachAttributeScoreCommand {
  constructor(public readonly input: CreateCoachAttributeScoreInput) {}
}
