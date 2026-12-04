import { CreateFixtureInput } from '@interfaces/graphql/inputs/create-fixture.input';

export class CreateFixtureCommand {
  constructor(public readonly input: CreateFixtureInput) {}
}
