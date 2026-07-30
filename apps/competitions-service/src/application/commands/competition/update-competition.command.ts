import { UpdateCompetitionInput } from '@interfaces/graphql/inputs/update-competition.input';

export class UpdateCompetitionCommand {
  constructor(public readonly input: UpdateCompetitionInput) {}
}
