import { CreateConfederationInput } from "@interfaces/graphql/inputs/confederation/create-confederation.input";

export class CreateConfederationCommand {

  constructor(public readonly input: CreateConfederationInput) {}
}
