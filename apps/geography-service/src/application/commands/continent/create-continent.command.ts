import { CreateContinentInput } from '@interfaces/graphql/inputs/create-continent.input';

export class CreateContinentCommand {
  constructor(public readonly input: CreateContinentInput) {}
}
