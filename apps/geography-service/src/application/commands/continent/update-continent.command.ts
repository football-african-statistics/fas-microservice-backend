import { UpdateContinentInput } from '@interfaces/graphql/inputs/continent/update-continent.input';

export class UpdateContinentCommand {
  constructor(public readonly input: UpdateContinentInput) {}
}
