import { UpdateFederationInput } from "@interfaces/graphql/inputs/federation/update-federation.input";

export class UpdateFederationCommand {
  constructor(
    public readonly input: UpdateFederationInput
  ) { }
}
