import { CreateCityInput } from "@interfaces/graphql/inputs/city/create-city.input";

export class CreateCityCommand {

  constructor(public readonly input: CreateCityInput) {
  }
}
