import { UpdateTeamInput } from '@interfaces/graphql/inputs/update-team.input';

export class UpdateTeamCommand {
  constructor(public readonly input: UpdateTeamInput) {}
}
