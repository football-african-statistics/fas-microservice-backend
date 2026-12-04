import { CreateCompetitionInput } from '@interfaces/graphql/inputs/create-competition.input';

export class CreateCompetitionCommand {
  constructor(public readonly input: CreateCompetitionInput) {}
}
