import { UpdateAssociationInput } from "@interfaces/graphql/inputs/association/update-association.input";

export class UpdateAssociationCommand {
  constructor(
    public readonly input: UpdateAssociationInput
  ) { }
}
