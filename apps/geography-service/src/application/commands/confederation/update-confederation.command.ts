import { UpdateConfederationInput } from "@interfaces/graphql/inputs/confederation/update-confederation.input";

export class UpdateConfederationCommand {
  constructor(
    public readonly input: UpdateConfederationInput
  ) { }
}
