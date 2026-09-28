import { UpdateRefereeEvaluationInput } from '@interfaces/graphql/inputs/update-referee-evaluation.input';

export class UpdateRefereeEvaluationCommand {
  constructor(public readonly input: UpdateRefereeEvaluationInput) {}
}
