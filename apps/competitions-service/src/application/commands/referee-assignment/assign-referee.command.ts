import { AssignRefereeInput } from '@interfaces/graphql/inputs/assign-referee.input';

export class AssignRefereeCommand {
  constructor(public readonly input: AssignRefereeInput) {}
}
