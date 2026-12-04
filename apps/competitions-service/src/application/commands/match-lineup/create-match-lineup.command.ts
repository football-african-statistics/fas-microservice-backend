import { CreateMatchLineupInput } from '@interfaces/graphql/inputs/create-match-lineup.input';

export class CreateMatchLineupCommand {
  constructor(public readonly input: CreateMatchLineupInput) {}
}
