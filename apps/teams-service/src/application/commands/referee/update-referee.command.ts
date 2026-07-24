import { UpdateRefereeInput } from '@interfaces/graphql/inputs/update-referee.input';

export class UpdateRefereeCommand {
  constructor(public readonly input: UpdateRefereeInput) {}
}
