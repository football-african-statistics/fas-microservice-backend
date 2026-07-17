import { CreateStadiumInput } from "@interfaces/graphql/inputs/stadium/create-stadium.input";

export class CreateStadiumCommand {
  constructor(public readonly input: CreateStadiumInput) { }
}
