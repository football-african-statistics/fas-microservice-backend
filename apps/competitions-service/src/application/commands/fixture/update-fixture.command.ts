import { UpdateFixtureInput } from '@interfaces/graphql/inputs/update-fixture.input';

export class UpdateFixtureCommand {
  constructor(public readonly input: UpdateFixtureInput) {}
}
