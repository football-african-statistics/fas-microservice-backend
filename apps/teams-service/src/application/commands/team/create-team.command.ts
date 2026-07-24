import { CreateTeamInput } from '@interfaces/graphql/inputs/create-team.input';

export class CreateTeamCommand {
  constructor(public readonly input: CreateTeamInput) {}
}
