import { CreateMatchInput } from '@interfaces/graphql/inputs/create-match.input';

export class CreateMatchCommand {
  constructor(public readonly input: CreateMatchInput) {}
}
