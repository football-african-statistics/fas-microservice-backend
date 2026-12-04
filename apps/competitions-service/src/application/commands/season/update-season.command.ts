import { UpdateSeasonInput } from '@interfaces/graphql/inputs/update-season.input';

export class UpdateSeasonCommand {
  constructor(public readonly input: UpdateSeasonInput) {}
}
