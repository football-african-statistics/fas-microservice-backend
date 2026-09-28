import { UpdateMatchLineupInput } from '@interfaces/graphql/inputs/update-match-lineup.input';

export class UpdateMatchLineupCommand {
  constructor(public readonly input: UpdateMatchLineupInput) {}
}
