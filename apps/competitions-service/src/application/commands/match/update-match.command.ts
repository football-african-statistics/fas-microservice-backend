import { UpdateMatchInput } from '@interfaces/graphql/inputs/update-match.input';

export class UpdateMatchCommand {
  constructor(public readonly input: UpdateMatchInput) {}
}
