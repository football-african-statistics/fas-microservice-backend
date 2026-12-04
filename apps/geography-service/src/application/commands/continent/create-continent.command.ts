import { CreateContinentInput } from '@interfaces/graphql/inputs/continent/create-continent.input';

export class CreateContinentCommand {
  constructor(public readonly input: CreateContinentInput) {}
}
