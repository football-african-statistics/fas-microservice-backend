import { CreateSeasonInput } from '@interfaces/graphql/inputs/create-season.input';

export class CreateSeasonCommand {
  constructor(public readonly input: CreateSeasonInput) {}
}
