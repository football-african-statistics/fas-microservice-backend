import { CreateRefereeEvaluationInput } from '@interfaces/graphql/inputs/create-referee-evaluation.input';

export class CreateRefereeEvaluationCommand {
  constructor(public readonly input: CreateRefereeEvaluationInput) {}
}
