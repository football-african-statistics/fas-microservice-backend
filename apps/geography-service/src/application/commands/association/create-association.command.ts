import { CreateAssociationInput } from "@interfaces/graphql/inputs/association/create-association.input";

export class CreateAssociationCommand {

  constructor(
    public readonly input: CreateAssociationInput
  ) { }
}
