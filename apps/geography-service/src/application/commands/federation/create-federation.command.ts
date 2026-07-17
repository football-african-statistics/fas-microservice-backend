import { CreateFederationInput } from "@interfaces/graphql/inputs/federation/create-federation.input";

export class CreateFederationCommand {

  constructor(public readonly input: CreateFederationInput) {

  }
}
