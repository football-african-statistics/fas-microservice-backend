import { CreateCountryInput } from "@interfaces/graphql/inputs/country/create-country.input";

export class CreateCountryCommand {
  constructor(public readonly input: CreateCountryInput) { }
}
