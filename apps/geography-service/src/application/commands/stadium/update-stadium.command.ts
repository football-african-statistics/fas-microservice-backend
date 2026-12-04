import { UpdateStadiumInput } from "@interfaces/graphql/inputs/stadium/update-stadium.input";

export class UpdateStadiumCommand {
  constructor(
    public readonly input: UpdateStadiumInput
  ) { }
}
