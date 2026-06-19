import { UpdateContinentInput } from '@interfaces/graphql/inputs/update-continent.input';

export class UpdateContinentCommand {
  constructor(public readonly input: UpdateContinentInput) {}
}
